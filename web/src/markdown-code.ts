import type { Token, Tokens } from "marked"

import { parseMarkdown } from "@/parse-markdown"

/** The innermost block that the text ends in. */
function lastBlock(tokens: Token[]): Token | undefined {
  const last = tokens.at(-1)
  if (last?.type === "list") return lastBlock((last as Tokens.List).items)
  if (last?.type === "list_item" || last?.type === "blockquote") {
    return lastBlock((last as Tokens.Blockquote).tokens)
  }
  return last
}

/** Whether the end of the text is code. A span counts from its first backtick, before the second one is typed. */
export function endsInCode(before: string) {
  const block = lastBlock(parseMarkdown(before))
  return block?.type === "code" || (block?.raw.split("`").length ?? 1) % 2 === 0
}
