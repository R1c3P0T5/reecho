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
