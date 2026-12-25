import type { Finding } from "@/api"
import { codeBlock, selfContained } from "@/markdown-edits"

const asPlainText = (text: string) => text.replace(/[\\*[\]<]/g, "\\$&")

/** Without its number and author, which mean nothing outside of the challenge. */
export const findingMarkdown = ({ title, body }: Finding) =>
  `## ${asPlainText(title)}\n\n${selfContained(body)}`.trimEnd()

const labelOf = (name: string) => asPlainText(name).replaceAll("`", "\\`")

/** A backtick would start code, so it is encoded, and with it the percent sign that encodes. */
function fileAddress(name: string) {
  if (/^[\p{L}\p{N}._-]+$/u.test(name)) return name
  const encoded = name.includes("`")
    ? name.replaceAll("%", "%25").replaceAll("`", "%60")
    : name
  return `<${encoded.replace(/[\\<>&]/g, "\\$&")}>`
}

/** Leads to the file by its name, as in a directory with the text and the file. */
export const fileLink = (name: string) =>
  `[${labelOf(name)}](${fileAddress(name)})`

/** The name without its ending says what the picture shows, until someone says it better. */
export const filePicture = (name: string) =>
  `![${asPlainText(name.replace(/\.[^.]*$/, "").replaceAll("`", "'"))}](${fileAddress(name)})`

export function fileCode(name: string, content: string) {
  const [, extension] = /\.([a-z\d]+)$/i.exec(name) ?? []
  return codeBlock(content, extension?.toLowerCase())
}
