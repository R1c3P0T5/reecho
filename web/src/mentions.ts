import type { Token, Tokens } from "marked"

import { parseMarkdown } from "@/parse-markdown"

// The server reads a mention by the same rules: the sign does not follow a letter of an email address,
// the sign can be full width, and a name has the characters that an account name can have.
const typedMention = /(?:^|[^A-Za-z0-9+@＠])[@＠]([A-Za-z0-9._-]{0,32})$/

/** The innermost block that the text ends in. */
function lastBlock(tokens: Token[]): Token | undefined {
  const last = tokens.at(-1)
  if (last?.type === "list") return lastBlock((last as Tokens.List).items)
  if (last?.type === "list_item" || last?.type === "blockquote") {
    return lastBlock((last as Tokens.Blockquote).tokens)
  }
  return last
}

/** The server skips code. A span counts from its first backtick, before the second one is typed. */
function isInCode(before: string) {
  const block = lastBlock(parseMarkdown(before))
  return block?.type === "code" || (block?.raw.split("`").length ?? 1) % 2 === 0
}

/** The mention that is being typed at the caret, and the part of the text that a name would replace. */
export function mentionAt(text: string, caret: number) {
  const before = text.slice(0, caret)
  const typed = typedMention.exec(before)?.[1]
  if (typed === undefined || isInCode(before)) return
  // The rest of a name goes with it, but not the punctuation after it, nor the word that the sign stands before.
  const [rest] = /^[A-Za-z0-9._-]*/.exec(text.slice(caret)) as RegExpExecArray
  const end = caret + (typed ? rest.replace(/[._-]+$/, "").length : 0)
  return { start: caret - typed.length - 1, end, typed }
}

/** Those that start with the typed text, then those that only contain it. */
export function matchingNames(names: readonly string[], typed: string) {
  const wanted = typed.toLowerCase()
  const rank = (name: string) => name.toLowerCase().indexOf(wanted)
  return names
    .filter((name) => rank(name) >= 0)
    .sort(
      (a, b) => Number(rank(a) > 0) - Number(rank(b) > 0) || a.localeCompare(b)
    )
}
