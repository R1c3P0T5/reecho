import {
  type Attachment,
  type AttachmentSource,
  RequestError,
  refusal,
} from "@/api"

/** The server gives up after 30 seconds without content, but a cut connection loses that answer too. */
const stallTimeoutMs = 60_000

/** `added` is false when the current version has this content already. */
export type Sent = { added: boolean; attachment: Attachment }

function answerOf(text: string) {
  // A proxy answers in its own format.
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

/** Uploads with XMLHttpRequest, because fetch does not tell how much it has sent. */
export function sendAttachment(
  challengeId: string,
  source: AttachmentSource,
  file: File,
  firstVersion: boolean,
  onProgress: (fraction: number) => void
) {
  const path = `/challenges/${challengeId}/attachments`
  const request = new XMLHttpRequest()
  let stallTimer: ReturnType<typeof setTimeout>
  const restartStallTimer = () => {
    clearTimeout(stallTimer)
    stallTimer = setTimeout(() => request.abort(), stallTimeoutMs)
  }

  const sent = new Promise<Sent>((resolve, reject) => {
    // Only listeners added before send() get the progress.
    request.upload.addEventListener("progress", ({ loaded, total }) => {
      // A request that waits for a free connection has sent nothing, and may wait for long.
      if (loaded > 0) restartStallTimer()
      onProgress(loaded / total)
    })
    request.addEventListener("loadend", () => {
      clearTimeout(stallTimer)
      const { status } = request
      if (status === 0) return reject(new RequestError())
      const answer = answerOf(request.responseText)
      if (status !== 200 && status !== 201) {
        return reject(refusal(path, status, answer))
      }
      if (!answer) return reject(new RequestError(status))
      resolve({ added: status === 201, attachment: answer })
    })
    const form = new FormData()
    form.append("source", source)
    if (firstVersion) form.append("first_version", "true")
    form.append("file", file)
    request.open("POST", `/api/v1${path}`)
    request.send(form)
  })
  return { sent, abort: () => request.abort() }
}
