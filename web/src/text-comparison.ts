type Comparison = { kind: "same" | "removed" | "added"; text: string }
export type TextPart = Comparison | { kind: "omitted"; text: string }

// A table has a cell for each pair of pieces. This many, over all tables of one comparison, take about 0.1 s.
const mostCells = 8_000_000

type Budget = { cells: number }

const contextLines = 2
const contextCharacters = 120

/** Texts without spaces between words are compared by character. */
const wordPattern =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]|[\p{L}\p{M}\p{N}_]+|\s+|./gsu

const linesOf = (text: string) => text.match(/[^\n]*\n|[^\n]+/g) ?? []
const wordsOf = (text: string) => text.match(wordPattern) ?? []

/** For each pair of positions, the length of the longest sequence that both rests have. */
function commonLengths(before: string[], after: string[]) {
  const width = after.length + 1
  const lengths = new Uint32Array((before.length + 1) * width)
  for (let i = before.length - 1; i >= 0; i--) {
    for (let j = after.length - 1; j >= 0; j--) {
      const at = i * width + j
      lengths[at] =
        before[i] === after[j]
          ? lengths[at + width + 1] + 1
          : Math.max(lengths[at + width], lengths[at + 1])
    }
  }
  return (i: number, j: number) => lengths[i * width + j]
}

function compareByTable(
  before: string[],
  after: string[],
  budget: Budget
): Comparison[] {
  const cells = before.length * after.length
  if (cells > budget.cells) {
    return replacement(before.join(""), after.join(""))
  }
  budget.cells -= cells
  const common = commonLengths(before, after)
  const parts: Comparison[] = []
  let removed = ""
  let added = ""
  let i = 0
  let j = 0
  while (i < before.length || j < after.length) {
    if (i < before.length && before[i] === after[j]) {
      parts.push(...replacement(removed, added))
      parts.push({ kind: "same", text: before[i] })
      removed = added = ""
      i++
      j++
    } else if (
      j === after.length ||
      (i < before.length && common(i + 1, j) >= common(i, j + 1))
    ) {
      removed += before[i++]
    } else {
      added += after[j++]
    }
  }
  return [...parts, ...replacement(removed, added)]
}

/** The texts as parts in reading order, a removed one before the added one that replaces it. */
function compare(
  before: string[],
  after: string[],
  budget: Budget
): Comparison[] {
  const shorter = Math.min(before.length, after.length)
  let start = 0
  while (start < shorter && before[start] === after[start]) start++
  let end = 0
  while (end < shorter - start && before.at(-1 - end) === after.at(-1 - end)) {
    end++
  }
  const same = (pieces: string[]): Comparison[] =>
    pieces.length > 0 ? [{ kind: "same", text: pieces.join("") }] : []
  return joinSame([
    ...same(before.slice(0, start)),
    ...compareByTable(
      before.slice(start, before.length - end),
      after.slice(start, after.length - end),
      budget
    ),
    ...same(before.slice(before.length - end)),
  ])
}

function replacement(before: string, after: string): Comparison[] {
  const parts: Comparison[] = [
    { kind: "removed", text: before },
    { kind: "added", text: after },
  ]
  return parts.filter(({ text }) => text)
}

const lengthOfSame = (parts: Comparison[]) =>
  parts.reduce(
    (sum, { kind, text }) =>
      kind === "same" ? sum + text.replace(/\s/g, "").length : sum,
    0
  )

/** Two sentences that share only a few words read better one after the other. */
function compareWords(before: string, after: string, budget: Budget) {
  const parts = joinChanges(compare(wordsOf(before), wordsOf(after), budget))
  const isAlike =
    lengthOfSame(parts) * 3 >= Math.min(before.length, after.length)
  return isAlike ? parts : replacement(before, after)
}

/** Joins changes with nothing but spaces and punctuation between them. */
function joinChanges(parts: Comparison[]) {
  const joined: Comparison[] = []
  let removed = ""
  let added = ""
  parts.forEach((part, index) => {
    const isBetween = index > 0 && index < parts.length - 1
    if (part.kind === "removed") removed += part.text
    else if (part.kind === "added") added += part.text
    else if (isBetween && !/[\p{L}\p{N}\n]/u.test(part.text)) {
      removed += part.text
      added += part.text
    } else {
      joined.push(...replacement(removed, added), part)
      removed = added = ""
    }
  })
  return [...joined, ...replacement(removed, added)]
}

/** The start of a text, up to a few lines. */
function startOf(text: string) {
  const lines = linesOf(text).slice(0, contextLines).join("")
  if (lines.length <= contextCharacters) return lines
  return Array.from(lines.slice(0, contextCharacters * 2))
    .slice(0, contextCharacters)
    .join("")
}

function endOf(text: string) {
  const lines = linesOf(text).slice(-contextLines).join("")
  if (lines.length <= contextCharacters) return lines
  return Array.from(lines).slice(-contextCharacters).join("")
}

/** Keeps of the unchanged text what stands beside a change. */
function omitUnchanged(parts: Comparison[]): TextPart[] {
  return parts.flatMap((part, index): TextPart[] => {
    if (part.kind !== "same") return [part]
    const start = index > 0 ? startOf(part.text) : ""
    const end = index < parts.length - 1 ? endOf(part.text) : ""
    const rest = part.text.slice(start.length, part.text.length - end.length)
    // The mark would take as much room as a short rest.
    if (rest.length <= contextCharacters && linesOf(rest).length <= 3) {
      return [part]
    }
    const kept = (text: string): TextPart[] =>
      text ? [{ kind: "same", text }] : []
    const isEndOfLines = part.text.at(-1 - end.length) === "\n"
    const text = [
      start && !start.endsWith("\n") ? " ⋯" : "⋯",
      end && (isEndOfLines ? "\n" : " "),
    ].join("")
    return [...kept(start), { kind: "omitted", text }, ...kept(end)]
  })
}

/** What differs between two texts, by line and then by word. */
export function compareTexts(before: string, after: string): TextPart[] {
  const budget = { cells: mostCells }
  const lines = compare(linesOf(before), linesOf(after), budget)
  const parts: Comparison[] = []
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index]
    const next = lines[index + 1]
    if (line.kind === "removed" && next?.kind === "added") {
      parts.push(...compareWords(line.text, next.text, budget))
      index++
    } else {
      parts.push(line)
    }
  }
  return omitUnchanged(joinSame(parts))
}

/** The words of a changed line can start and end like the lines around it. */
function joinSame(parts: Comparison[]) {
  const joined: Comparison[] = []
  for (const part of parts) {
    const last = joined.at(-1)
    if (last?.kind === "same" && part.kind === "same") {
      joined[joined.length - 1] = { kind: "same", text: last.text + part.text }
    } else {
      joined.push(part)
    }
  }
  return joined
}
