import { decoded } from "@/decoded"
import type { LocalFile } from "@/dropped-files"
import { type Address, findAddresses } from "@/markdown-addresses"

export const isMarkdownFile = ({ file }: LocalFile) =>
  /\.(md|markdown)$/i.test(file.name)

/** A scheme of one letter is a drive of Windows. */
export const isRemote = (target: string) =>
  /^(\/\/|(?!file:)[a-z][a-z\d+.-]+:)/i.test(target)

const segmentsOf = (path: string) =>
  path
    .normalize("NFC")
    .replaceAll("\\", "/")
    .replace(/^file:\/*/i, "/")
    .split("/")
    .filter((segment) => segment !== "" && segment !== ".")

function joined(directory: string[], path: string[]) {
  const result = [...directory]
  for (const segment of path) {
    if (segment === "..") result.pop()
    else result.push(segment)
  }
  return result.join("/")
}

function sharedEnd(one: string[], other: string[]) {
  let count = 0
  while (count < one.length && one.at(-1 - count) === other.at(-1 - count)) {
    count++
  }
  return count
}

/** Finds the files that addresses of a text name, among those that were dropped with it. */
export function fileFinder(files: LocalFile[]) {
  const listed = files.map((local) => ({
    local,
    segments: segmentsOf(local.path),
  }))
  const byPath = new Map(
    listed.map(({ local, segments }) => [segments.join("/"), local])
  )
  const byName = new Map<string | undefined, typeof listed>()
  for (const each of listed) {
    const name = each.segments.at(-1)
    byName.set(name, [...(byName.get(name) ?? []), each])
  }

  function find(path: string, directory: string[]) {
    const segments = segmentsOf(path)
    const isRelative = !/^([/\\]|file:|[a-z]:)/i.test(path)
    const beside = isRelative && byPath.get(joined(directory, segments))
    if (beside) return beside
    const named = byName.get(segments.at(-1)) ?? []
    const scores = named.map((each) => sharedEnd(each.segments, segments))
    const best = Math.max(...scores)
    const closest = named.filter((_, index) => scores[index] === best)
    return closest.length === 1 ? closest[0].local : undefined
  }

  /** `textPath` is where the text is, from which its addresses start. */
  return ({ target }: Address, textPath = "") => {
    if (isRemote(target) || target.startsWith("#")) return
    const directory = segmentsOf(textPath).slice(0, -1)
    return find(decoded(target), directory) ?? find(target, directory)
  }
}

/** Whether the page shows a team file for the address. */
export const leadsTo = (target: string, names: Set<string>) => {
  const name = target.replace(/^\.\//, "")
  return names.has(name) || names.has(decoded(name))
}

/** The local files that a text names and the team does not have. */
export function missingAddresses(text: string, teamNames: string[]) {
  const names = new Set(teamNames)
  const missing = findAddresses(text)
    .filter(
      ({ target, isPicture }) =>
        !isRemote(target) &&
        // A link without an ending leads to a page, not to a file.
        (isPicture || /\.[a-z\d]{1,8}$/i.test(target)) &&
        !leadsTo(target, names)
    )
    .map(({ target }) => decoded(target))
  return [...new Set(missing)]
}

/** Drops the lines at the start that an export writes anew: the title headings and a quoted solver. */
export function withoutOwnHeadings(
  text: string,
  titles: string[],
  solvers: string[]
) {
  const isOneOf = (names: string[], text = "") =>
    names.some(
      (name) => name.toLocaleLowerCase() === text.trim().toLocaleLowerCase()
    )
  const lines = text.split("\n")
  const start = lines.findIndex((line, index) => {
    const title = /^#{1,6}\s+(.*?)(?:\s+#+)?\s*$/.exec(line)?.[1]
    // A longer quote is text of its own.
    const quoted =
      !lines[index + 1]?.startsWith(">") && /^>(.*)/.exec(line)?.[1]
    return !(
      !line.trim() ||
      isOneOf(titles, title) ||
      isOneOf(solvers, quoted || "")
    )
  })
  return start < 0 ? "" : lines.slice(start).join("\n")
}

/** Front matter is metadata of the file. A rule at the start of a text is not one. */
function withoutFrontMatter(text: string) {
  const lines = text.split("\n")
  if (lines[0] !== "---" || !/^[\w-]+:/.test(lines[1] ?? "")) return text
  const end = lines.findIndex(
    (line, index) => index > 1 && /^(---|\.\.\.)$/.test(line.trimEnd())
  )
  return end < 0 ? text : lines.slice(end + 1).join("\n")
}

/** The Markdown of a file, without what belongs to the file alone. */
export const documentText = (content: string) =>
  withoutFrontMatter(content.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n"))
