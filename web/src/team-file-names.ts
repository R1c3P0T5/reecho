import { type Attachment, type FullChallenge, getAttachmentBytes } from "@/api"
import { freeName } from "@/pasted-files"

/** The files that the team has now. The name of a deleted one is free again. */
export const liveTeamFiles = ({ attachments }: FullChallenge) =>
  attachments.filter(({ source, deletion }) => source === "team" && !deletion)

/** A file that is or will be among the team files. */
export type TeamContent =
  { name: string; file: File } | { name: string; stored: Attachment }

async function hasContent(content: TeamContent, file: File) {
  const version =
    "stored" in content ? content.stored.versions.at(-1) : undefined
  const size = "file" in content ? content.file.size : version?.size
  if (size !== file.size) return false
  // crypto.subtle is missing without HTTPS, so the bytes are compared.
  const other =
    "file" in content
      ? content.file.arrayBuffer()
      : getAttachmentBytes(content.stored.id, version?.version ?? 0)
  try {
    const [mine, theirs] = await Promise.all([file.arrayBuffer(), other])
    const bytes = new Uint8Array(theirs)
    return new Uint8Array(mine).every((byte, index) => byte === bytes[index])
  } catch {
    return false
  }
}

/**
 * Names each file as a team file. One that the team has already keeps that name.
 * The others get names of their own and are to be uploaded.
 */
export async function teamFileNames(files: File[], team: TeamContent[]) {
  const contents = new Map(team.map((content) => [content.name, content]))
  const names = new Map<File, string>()
  const added: File[] = []
  for (const file of files) {
    const tried = new Set<string>()
    for (;;) {
      const name = freeName(file.name.trim(), tried)
      const content = contents.get(name)
      if (content && !(await hasContent(content, file))) {
        tried.add(name)
        continue
      }
      names.set(file, name)
      if (!content) {
        contents.set(name, { name, file })
        added.push(
          name === file.name
            ? file
            : new File([file], name, { type: file.type })
        )
      }
      break
    }
  }
  return { names, added }
}
