import { parseMarkdown } from "@/parse-markdown"

/** The text from start to end becomes the replacement. The caret then selects a part of it. */
export type Edit = {
  start: number
  end: number
  replacement: string
  selectionStart: number
  selectionEnd: number
}

export type MakeEdit = (text: string, start: number, end: number) => Edit

/** Code may contain backticks. Its fence must be longer than any run of them. */
function fenceFor(code: string, minLength: number) {
  const runs = code.match(/`+/g) ?? []
  return "`".repeat(
    runs.reduce((length, run) => Math.max(length, run.length + 1), minLength)
  )
}

export function inlineCode(code: string) {
  const fence = fenceFor(code, 1)
  const space = fence.length > 1 ? " " : ""
  return fence + space + code + space + fence
}

export function codeBlock(code: string, language = "") {
  const fence = fenceFor(code, 3)
  return `${fence}${language}\n${code.trimEnd()}\n${fence}`
}

/** Whether a paragraph below the text stays a paragraph, as no block of the text takes it in. */
function leavesRestAlone(markdown: string) {
  const last = parseMarkdown(`${markdown}\n\nx`).at(-1)
  return last?.type === "paragraph" && last.raw === "x"
}

/** The text as it is, with its open fence closed, or else as code, so that what comes after it stays outside. */
export function selfContained(markdown: string) {
  if (leavesRestAlone(markdown)) return markdown
  const last = parseMarkdown(markdown).at(-1)
  const [, fence] = /^ {0,3}(`{3,}|~{3,})/.exec(last?.raw ?? "") ?? []
  const closed = `${markdown.trimEnd()}\n${fence}`
  return fence && leavesRestAlone(closed) ? closed : codeBlock(markdown)
}

/** Puts the text behind the selection, apart from the word before it. Then selects the given part of it. */
export const insertInline =
  (markdown: string, part = ""): MakeEdit =>
  (text, _start, end) => {
    const space = /[\w.,:;!?)]/.test(text.charAt(end - 1)) ? " " : ""
    const start = end + space.length
    const selectionStart =
      start + (part ? markdown.indexOf(part) : markdown.length)
    return {
      start: end,
      end,
      replacement: space + markdown,
      selectionStart,
      selectionEnd: selectionStart + part.length,
    }
  }

/** Puts the text in paragraphs of its own below the line of the caret, which goes to the line after them. */
export const insertParagraphs =
  (markdown: string): MakeEdit =>
  (text, _start, end) => {
    const isLineStart = end === 0 || text[end - 1] === "\n"
    const lineEnd = text.indexOf("\n", end)
    const at = isLineStart ? end : lineEnd < 0 ? text.length : lineEnd
    const before = text.slice(0, at)
    const after = text.slice(at)
    const breaksBefore = before.length - before.replace(/\n+$/, "").length
    const breaksAfter = after.length - after.replace(/^\n+/, "").length
    const opening = before.trim()
      ? "\n".repeat(Math.max(0, 2 - breaksBefore))
      : ""
    const closing = "\n".repeat(
      Math.max(0, (after.trim() ? 2 : 1) - breaksAfter)
    )
    const caret = at + opening.length + markdown.length + 1
    return {
      start: at,
      end: at,
      replacement: opening + markdown + closing,
      selectionStart: caret,
      selectionEnd: caret,
    }
  }

/** Changes the text into what `change` makes of it, in one undo step that spans no more than differs. */
export const changeText =
  (change: (text: string) => string): MakeEdit =>
  (text) => {
    const next = change(text)
    const shorter = Math.min(text.length, next.length)
    let start = 0
    while (start < shorter && text[start] === next[start]) start++
    let same = 0
    while (same < shorter - start && text.at(-1 - same) === next.at(-1 - same))
      same++
    const replacement = next.slice(start, next.length - same)
    // The end of the change may lie within an address, where the next file would be named.
    const lineEnd = next.indexOf("\n", start + replacement.length)
    const caret = lineEnd < 0 ? next.length : lineEnd
    return {
      start,
      end: text.length - same,
      replacement,
      selectionStart: caret,
      selectionEnd: caret,
    }
  }

/** Signs next to a space would not count as Markdown. */
function withoutOuterSpace(text: string, start: number, end: number) {
  const selected = text.slice(start, end)
  if (!selected.trim()) return { start, end, selected }
  const from = start + selected.length - selected.trimStart().length
  const trimmed = selected.trim()
  return { start: from, end: from + trimmed.length, selected: trimmed }
}

function toggleSigns(
  text: string,
  start: number,
  end: number,
  opening: string,
  closing: string
): Edit {
  const outerStart = start - opening.length
  const outerEnd = end + closing.length
  const hasSigns =
    outerStart >= 0 &&
    text.slice(outerStart, start) === opening &&
    text.slice(end, outerEnd) === closing
  const selected = text.slice(start, end)
  if (hasSigns) {
    return {
      start: outerStart,
      end: outerEnd,
      replacement: selected,
      selectionStart: outerStart,
      selectionEnd: outerStart + selected.length,
    }
  }
  return {
    start,
    end,
    replacement: opening + selected + closing,
    selectionStart: start + opening.length,
    selectionEnd: end + opening.length,
  }
}

export function toggleBold(text: string, from: number, to: number) {
  const { start, end } = withoutOuterSpace(text, from, to)
  return toggleSigns(text, start, end, "**", "**")
}

export function toggleCode(text: string, from: number, to: number) {
  const { start, end, selected } = withoutOuterSpace(text, from, to)
  const fence = fenceFor(selected, 1)
  const space = fence.length > 1 ? " " : ""
  return toggleSigns(text, start, end, fence + space, space + fence)
}

export function insertCodeBlock(
  text: string,
  start: number,
  end: number
): Edit {
  const code = text.slice(start, end)
  const fence = fenceFor(code, 3)
  const opening = `${start > 0 && text[start - 1] !== "\n" ? "\n" : ""}${fence}\n`
  const closing = `${code.endsWith("\n") ? "" : "\n"}${fence}${end < text.length && text[end] !== "\n" ? "\n" : ""}`
  return {
    start,
    end,
    replacement: opening + code + closing,
    selectionStart: start + opening.length,
    selectionEnd: end + opening.length,
  }
}

export function insertLink(text: string, from: number, to: number): Edit {
  const { start, end, selected } = withoutOuterSpace(text, from, to)
  if (/^https?:\/\/\S+$/i.test(selected)) {
    return {
      start,
      end,
      replacement: `[](${selected})`,
      selectionStart: start + 1,
      selectionEnd: start + 1,
    }
  }
  const address = "https://"
  const addressStart = end + "[](".length
  return {
    start,
    end,
    replacement: `[${selected}](${address})`,
    selectionStart: selected ? addressStart : start + 1,
    selectionEnd: selected ? addressStart + address.length : start + 1,
  }
}

const bullet = "- "

export function toggleList(text: string, from: number, to: number): Edit {
  const start = text.lastIndexOf("\n", from - 1) + 1
  const lastSelected = to > from && text[to - 1] === "\n" ? to - 1 : to
  const lineEnd = text.indexOf("\n", lastSelected)
  const end = lineEnd < 0 ? text.length : lineEnd
  const lines = text.slice(start, end).split("\n")
  const isItem = (line: string) => line.startsWith(bullet)
  const isBlank = (line: string) => lines.length > 1 && !line.trim()

  const isList = lines.every((line) => isItem(line) || isBlank(line))
  const replacement = lines
    .map((line) => {
      if (isBlank(line)) return line
      if (isList) return line.slice(bullet.length)
      return isItem(line) ? line : bullet + line
    })
    .join("\n")

  const replacementEnd = start + replacement.length
  return {
    start,
    end,
    replacement,
    selectionStart: lines.length > 1 ? start : replacementEnd,
    selectionEnd: replacementEnd,
  }
}
