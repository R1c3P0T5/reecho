import { Parser, Renderer, type Token, type Tokens } from "marked"

import { parseMarkdown } from "@/parse-markdown"
import { readHtml, softBreakTag } from "@/read-html"
import { someToken } from "@/some-token"
import { isUnlinkedAddress, webAddress } from "@/web-address"

const softBreak = `<${softBreakTag}></${softBreakTag}>`

class HtmlRenderer extends Renderer {
  override br() {
    return softBreak
  }

  override text(token: Parameters<Renderer["text"]>[0]) {
    const html = super.text(token)
    const isSource = token.type === "text" && !token.tokens && !token.escaped
    return isSource ? html.replaceAll("\n", softBreak) : html
  }
}

type OrganizerText = {
  tokens: Token[]
  /** Whether the source has more to tell than the page shows. */
  differsFromSource: boolean
  /** Whether that is content, not only how it looks. */
  hidesContent: boolean
}

/** The links and images whose address is not their text. */
const someNamedLink = (
  tokens: Token[],
  test: (link: Tokens.Link | Tokens.Image) => boolean
) =>
  someToken(
    tokens,
    (token) =>
      (token.type === "image" || (token.type === "link" && !token.autolink)) &&
      test(token)
  )

/** Definitions, titles and addresses that the page leaves out. */
const hidesMarkdown = (tokens: Token[]) =>
  someToken(tokens, (token) => token.type === "def") ||
  someNamedLink(
    tokens,
    ({ title, href }) => Boolean(title) || isUnlinkedAddress(href)
  )

/** Where a relative address leads depends on the connection to CTFd. */
const mayHideAddress = (tokens: Token[]) =>
  someNamedLink(tokens, ({ href }) => !webAddress(href))

const hasHtml = (tokens: Token[]) =>
  someToken(tokens, (token) => token.type === "html")

/** Reads Markdown with HTML in it, as CTFd does. */
export function readOrganizerText(text: string): OrganizerText {
  const tokens = parseMarkdown(text)
  const hidesSome = hidesMarkdown(tokens)
  const read =
    hasHtml(tokens) &&
    readHtml(new Parser({ renderer: new HtmlRenderer() }).parse(tokens))
  if (!read) {
    return {
      tokens,
      differsFromSource: hidesSome || mayHideAddress(tokens),
      hidesContent: hidesSome,
    }
  }
  return {
    tokens: read.tokens,
    differsFromSource: true,
    hidesContent: hidesSome || read.hidesSource,
  }
}

export const parseOrganizerText = (text: string) =>
  readOrganizerText(text).tokens
