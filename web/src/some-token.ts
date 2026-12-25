import type { MarkedToken, Token } from "marked"

import type { HtmlToken } from "@/read-html"

export type TextToken = MarkedToken | HtmlToken

function childrenOf(token: TextToken): Token[][] {
  if (token.type === "list") return token.items.map((item) => item.tokens)
  if (token.type === "table") {
    return [token.header, ...token.rows].flat().map((cell) => cell.tokens)
  }
  if (token.type === "details") return [token.summary, token.tokens]
  return "tokens" in token && token.tokens ? [token.tokens] : []
}

/** Whether a token or one inside it passes the test. */
export function someToken(
  tokens: Token[],
  test: (token: TextToken) => boolean
): boolean {
  return (tokens as TextToken[]).some(
    (token) =>
      test(token) ||
      childrenOf(token).some((children) => someToken(children, test))
  )
}
