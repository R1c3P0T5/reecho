import { type AttachmentSource, maxAttachmentBytes, RequestError } from "@/api"
import { type Sent, sendAttachment } from "@/send-attachment"

// A browser opens 6 connections to one server over HTTP/1.1, which the pages and their event stream need too.
const maxSending = 2

export type Upload = {
  id: number
  userId: string
  challenge: { id: string; name: string }
  source: AttachmentSource
  /** Chosen together with its new challenge, so the file belongs to the first version. */
  firstVersion?: boolean
  file: File
  state: "waiting" | "sending" | "failed" | "unchanged"
  /** The part of the file that has left the browser, from 0 to 1. */
  progress: number
  failure?: RequestError
  /** A failure that no page has shown beside its challenge. */
  unnoticed?: boolean
}

export const isUnderWay = ({ state }: Upload) =>
  state === "waiting" || state === "sending"

/** A folder that was dropped looks like a file, but cannot be read. */
export type PickedFile = { file: File; isFolder?: boolean }

type UploadTarget = Pick<
  Upload,
  "userId" | "challenge" | "source" | "firstVersion"
>

type SentListener = (upload: Upload, sent: Sent) => void

/** Outlives the pages, so that an upload goes on when the user leaves its challenge. */
let uploads: Upload[] = []
let lastId = 0
const aborts = new Map<number, () => void>()
/** Whose uploads may be sent. Unset while the tab does not know whose session cookie a request would carry. */
let sender: string | undefined
const listeners = new Set<() => void>()
const sentListeners = new Set<SentListener>()
/** The IDs of the challenges whose uploads are on the page, once for each place. */
const shownChallenges: string[] = []

export const currentUploads = () => uploads

export function subscribeToUploads(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Tells of every upload that the server has taken. */
export function onUploadSent(listener: SentListener) {
  sentListeners.add(listener)
  return () => {
    sentListeners.delete(listener)
  }
}

/** Makes the browser ask before the tab closes. */
const holdTab = (event: BeforeUnloadEvent) => event.preventDefault()

function show(next: Upload[]) {
  uploads = next
  if (uploads.some(isUnderWay)) addEventListener("beforeunload", holdTab)
  else removeEventListener("beforeunload", holdTab)
  for (const listener of listeners) listener()
}

const update = (id: number, changes: Partial<Upload>) =>
  show(uploads.map((each) => (each.id === id ? { ...each, ...changes } : each)))

const without = (id: number) => uploads.filter((each) => each.id !== id)

export function noticeUploads(matches: (upload: Upload) => boolean) {
  if (!uploads.some((each) => each.unnoticed && matches(each))) return
  show(
    uploads.map((each) =>
      matches(each) ? { ...each, unnoticed: false } : each
    )
  )
}

/** Counts the failures of a challenge as seen while its page shows them. Gives a function that ends this. */
export function showUploadsOf(challengeId: string) {
  shownChallenges.push(challengeId)
  noticeUploads((upload) => upload.challenge.id === challengeId)
  return () => {
    shownChallenges.splice(shownChallenges.indexOf(challengeId), 1)
  }
}

/** What the server would refuse only after it has the whole file. */
export function refusalBeforeSending({ file, isFolder }: PickedFile) {
  if (isFolder) return new RequestError(422, "folder_upload")
  if (file.size > maxAttachmentBytes) {
    return new RequestError(413, "file_too_large")
  }
}

export function addUploads(target: UploadTarget, files: PickedFile[]) {
  const added = files.map((picked): Upload => {
    const failure = refusalBeforeSending(picked)
    return {
      ...target,
      id: ++lastId,
      file: picked.file,
      state: failure ? "failed" : "waiting",
      progress: 0,
      failure,
    }
  })
  show([...uploads, ...added])
  sendWaiting()
}

export function retryUpload(id: number) {
  update(id, {
    state: "waiting",
    progress: 0,
    failure: undefined,
    unnoticed: false,
  })
  sendWaiting()
}

function removeWhere(matches: (upload: Upload) => boolean) {
  const gone = uploads.filter(matches)
  // All at once, so that none of them is the next to start.
  if (gone.length > 0) show(uploads.filter((each) => !matches(each)))
  for (const { id } of gone) {
    const abort = aborts.get(id)
    aborts.delete(id)
    abort?.()
  }
  sendWaiting()
}

/** Cancels an upload that runs or waits, and forgets one that has ended. */
export const removeUpload = (id: number) =>
  removeWhere((upload) => upload.id === id)

/** Starts no further upload until keepUploadsOf() tells whose session it is. */
export function holdUploads() {
  sender = undefined
}

/** Nothing of one account may stay for the next. */
export function keepUploadsOf(userId: string) {
  sender = userId
  removeWhere((upload) => upload.userId !== userId)
}

export function removeUploads() {
  holdUploads()
  removeWhere(() => true)
}

const isSameFile = (one: Upload, other: Upload) =>
  one.challenge.id === other.challenge.id &&
  one.source === other.source &&
  one.file.name.trim() === other.file.name.trim()

/** Versions of one file go one after another, so that the one chosen last ends up current. */
const mayStart = (upload: Upload) =>
  upload.state === "waiting" &&
  upload.userId === sender &&
  !uploads.some(
    (other) => other.state === "sending" && isSameFile(other, upload)
  )

function sendWaiting() {
  while (aborts.size < maxSending) {
    const next = uploads.find(mayStart)
    if (!next) return
    send(next)
  }
}

/** A file that has changed or is gone since the user chose it cannot be read. */
const isReadable = (file: File) =>
  file
    .slice(0, 1)
    .arrayBuffer()
    .then(
      () => true,
      () => false
    )

async function send(upload: Upload) {
  const { id, challenge, source, firstVersion = false, file } = upload
  const request = sendAttachment(
    challenge.id,
    source,
    file,
    firstVersion,
    (progress) => update(id, { progress })
  )
  aborts.set(id, request.abort)
  update(id, { state: "sending" })
  try {
    const sent = await request.sent
    if (!aborts.delete(id)) return
    if (sent.added) show(without(id))
    else update(id, { state: "unchanged" })
    for (const listener of sentListeners) listener(upload, sent)
  } catch (error) {
    // A cancelled upload is gone already.
    if (!aborts.delete(id)) return
    let failure = error as RequestError
    // The next request could carry the cookie of another account.
    if (failure.code === "unauthenticated") holdUploads()
    if (failure.status === undefined && !(await isReadable(file))) {
      failure = new RequestError(422, "file_unreadable")
    }
    // The login page takes the place of the challenge before anyone has read it.
    const unnoticed =
      !shownChallenges.includes(challenge.id) ||
      failure.code === "unauthenticated"
    update(id, { state: "failed", failure, unnoticed })
  }
  sendWaiting()
}
