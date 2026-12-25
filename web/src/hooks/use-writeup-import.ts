import { useState } from "react"

import { type FullChallenge, textOf } from "@/api"
import type { LocalFile } from "@/dropped-files"
import { useCompetition } from "@/hooks/use-competition"
import { useEditTarget } from "@/hooks/use-edit-target"
import { useIsMounted } from "@/hooks/use-is-mounted"
import { useViewer } from "@/hooks/use-viewer"
import { useText } from "@/i18n/language"
import {
  findAddresses,
  withoutPictureSizes,
  withTeamFiles,
} from "@/markdown-addresses"
import { changeText } from "@/markdown-edits"
import { type TeamContent, teamFileNames } from "@/team-file-names"
import { addUploads, currentUploads, type PickedFile } from "@/uploads"
import { visibleText } from "@/visible-text"
import {
  documentText,
  fileFinder,
  isMarkdownFile,
  leadsTo,
  withoutOwnHeadings,
} from "@/writeup-import"

/** Far above what a writeup may hold, and still quick to read. */
const maxDocumentBytes = 1024 * 1024

export type ImportChoice = "replace" | "append"

/** A Markdown file that waits for the user to say what becomes of it. */
type Waiting = {
  document: LocalFile
  content: string
  others: LocalFile[]
}

type Options = {
  challenge: FullChallenge
  /** The text of the editor. */
  markdown: string
  /** Uploads files and names them at the end of the selection, as any dropped file. */
  onAttach: (files: PickedFile[]) => void
  /** The text may still change until this is over. */
  onImport: (running: Promise<void>) => void
}

/** Takes dropped files into a writeup: a Markdown file with its pictures, or files that the text misses. */
export function useWriteupImport({
  challenge,
  markdown,
  onAttach,
  onImport,
}: Options) {
  const text = useText().writeup.import
  const viewer = useViewer()
  const competition = useCompetition().competition.name
  const applyEdit = useEditTarget()
  const isMounted = useIsMounted()
  const [waiting, setWaiting] = useState<Waiting>()
  const [notes, setNotes] = useState<string[]>([])
  const note = (next: string) => setNotes((notes) => [...notes, next])

  function teamContents(): TeamContent[] {
    const stored = challenge.attachments
      .filter(({ source }) => source === "team")
      .map((attachment) => ({ name: attachment.name, stored: attachment }))
    const onTheWay = currentUploads()
      .filter(
        (upload) =>
          upload.challenge.id === challenge.id &&
          upload.source === "team" &&
          upload.state !== "failed"
      )
      .map(({ file }) => ({ name: file.name, file }))
    return [...stored, ...onTheWay]
  }

  /** Uploads what the team does not have, and gives the name of each file. */
  async function addToTeam(files: File[], contents: TeamContent[]) {
    const { names, added } = await teamFileNames(files, contents)
    if (!isMounted.current) return
    addUploads(
      {
        userId: viewer.id,
        challenge: { id: challenge.id, name: challenge.name },
        source: "team",
      },
      added.map((file) => ({ file }))
    )
    return names
  }

  /** `replaced` is the text that the user has seen and gives up. Any other text stays. */
  async function importText(
    { document, content, others }: Waiting,
    replaced?: string
  ) {
    const source = withoutPictureSizes(
      withoutOwnHeadings(
        documentText(content),
        [competition, challenge.category, challenge.name],
        challenge.flags
          .filter(({ status }) => status === "accepted")
          .map(({ actor }) => actor.user.name)
      )
    )
    const find = fileFinder(others)
    const fileOf = (address: Parameters<typeof find>[0]) =>
      find(address, document.path)?.file
    const named = new Set(
      findAddresses(source)
        .map(fileOf)
        .filter((file) => file !== undefined)
    )
    const names = await addToTeam([...named], teamContents())
    if (!names) return
    const result = withTeamFiles(source, (address) => {
      const file = fileOf(address)
      return file && names.get(file)
    })
    applyEdit(
      changeText((current) =>
        current !== replaced && current.trim()
          ? `${current.replace(/\n+$/, "")}\n\n${result}`
          : result
      )
    )
    if (others.length > named.size) {
      note(text.skipped(others.length - named.size))
    }
  }

  async function readDocument(document: LocalFile, others: LocalFile[]) {
    const { file } = document
    const content =
      file.size > maxDocumentBytes
        ? undefined
        : textOf(await file.arrayBuffer().catch(() => new ArrayBuffer(0)))
    if (content === undefined) {
      note(text.unreadable(visibleText(file.name)))
      return
    }
    const read = { document, content, others }
    if (markdown.trim()) setWaiting(read)
    else await importText(read, markdown)
  }

  /** Attaches the files that came by themselves. Of a folder, only what a text names is uploaded. */
  function attach(files: LocalFile[]) {
    const loose = files.filter(({ path }) => !path.includes("/"))
    if (loose.length > 0) onAttach(loose.map(({ file }) => ({ file })))
    if (files.length > loose.length) {
      note(text.skipped(files.length - loose.length))
    }
  }

  /** Adds the files that the text already names, and attaches the rest. */
  async function fill(files: LocalFile[]) {
    const contents = teamContents()
    const teamNames = new Set(contents.map(({ name }) => name))
    const find = fileFinder(files)
    const missedFile = (address: Parameters<typeof find>[0]) =>
      leadsTo(address.target, teamNames) ? undefined : find(address)?.file
    const missed = new Set(
      findAddresses(markdown)
        .map(missedFile)
        .filter((file) => file !== undefined)
    )
    if (missed.size === 0) {
      attach(files)
      return
    }
    const names = await addToTeam([...missed], contents)
    if (!names) return
    // First, while the caret is where the user left it.
    attach(files.filter(({ file }) => !missed.has(file)))
    applyEdit(
      changeText((current) =>
        withTeamFiles(current, (address) => {
          const file = missedFile(address)
          return file && names.get(file)
        })
      )
    )
  }

  /** Pasted files without a Markdown file are attached where the caret is. */
  async function take(files: LocalFile[], isPasted: boolean) {
    setNotes([])
    const documents = files.filter(isMarkdownFile)
    const [document] = documents
    if (documents.length > 1) note(text.oneDocument)
    else if (document) {
      await readDocument(
        document,
        files.filter((each) => each !== document)
      )
    } else if (files.length === 0) return
    else if (isPasted) attach(files)
    else await fill(files)
  }

  const receive = (files: LocalFile[], isPasted = false) =>
    onImport(take(files, isPasted))

  function choose(choice: ImportChoice | undefined) {
    setWaiting(undefined)
    if (!waiting || !choice) return
    onImport(importText(waiting, choice === "replace" ? markdown : undefined))
  }

  return {
    receive,
    notes,
    question: waiting && { name: waiting.document.file.name },
    choose,
  }
}
