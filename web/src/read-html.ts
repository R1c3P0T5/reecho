import type { MarkedToken, Token, Tokens } from "marked"

import { isUnlinkedAddress } from "@/web-address"

type InlineFormat = "strong" | "em" | "del" | "u" | "sub" | "sup"

/** What HTML can say and Markdown cannot. */
export type HtmlToken =
  { type: "u" | "sub" | "sup"; raw: string; tokens: Token[] } | Details

export type Details = {
  type: "details"
  raw: string
  summary: Token[]
  tokens: Token[]
}

/** Stands for a line break that Markdown made, which counts for nothing beside a `<br>`. */
export const softBreakTag = "soft-break"

const formats: Record<string, InlineFormat> = {
  b: "strong",
  strong: "strong",
  i: "em",
  em: "em",
  cite: "em",
  dfn: "em",
  var: "em",
  del: "del",
  s: "del",
  strike: "del",
  ins: "u",
  u: "u",
  sub: "sub",
  sup: "sup",
}

const names = (list: string) => new Set(list.split(" "))
const codeTags = names("code kbd samp tt")
const mediaTags = names("iframe video audio source embed object")
const unreadTags = names("script style template")
/** Those that are often left open. */
const openTags = names(
  `${softBreakTag} br center dd details div dt hr li ol p pre table tbody td tfoot th thead tr ul wbr`
)
const blockTags = names(
  "address article aside blockquote caption center dd details dialog dir div dl dt fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 header hgroup hr legend li main menu nav ol optgroup option p pre section summary table tbody td tfoot th thead tr ul"
)
/** Those that hold nothing that a reader could miss. */
const knownAttributes = names(
  "align allow allowfullscreen alt autoplay bgcolor border cellpadding cellspacing checked class color controls disabled face frameborder height href id lang loading loop muted open playsinline preload rel size src start style target type valign width"
)

// Without these limits, a hostile text of 64 KiB stalls the page.
const maxDepth = 10
const maxTags = 5000
const maxTokens = 20_000
const maxCodeBlocks = 500
const maxReopenedTags = 200_000

const formattingTag =
  /<(?:b|big|code|em|font|i|nobr|s|small|strike|strong|tt|u)(?=[\s/>])>?/gi

/** A parser opens the formatting that is still open again in every block: three of each kind, and any number of kinds. */
function takesTooLong(html: string) {
  const tags = html.match(/</g)?.length ?? 0
  const found = html.match(formattingTag) ?? []
  const bare = found.filter((tag) => tag.endsWith(">"))
  const kinds = found.length - bare.length + 3 * new Set(bare).size
  return tags > maxTags || kinds * tags > maxReopenedTags
}

const nameOf = (element: Element) => element.localName.toLowerCase()

/** The elements around a block, which are no lines of text themselves. */
function findBlockHolders(root: Element) {
  const holders = new Set<Element>()
  for (const element of root.querySelectorAll([...blockTags].join())) {
    let holder = element.parentElement
    while (holder && !holders.has(holder)) {
      holders.add(holder)
      holder = holder.parentElement
    }
  }
  return holders
}

type Break = Tokens.Br & { isSoft: boolean }

const lineBreak = (isSoft: boolean): Break => ({
  type: "br",
  raw: "\n",
  isSoft,
})

const isBlank = (token: Token) => token.type === "text" && !token.raw.trim()

/** Drops the breaks at both ends, and the soft ones beside a hard one or each other. */
function tidyBreaks(tokens: Token[]) {
  const tidy: Token[] = []
  let hard = 0
  let hasSoft = false
  for (const token of tokens) {
    if (token.type === "br") {
      if ((token as Break).isSoft) hasSoft = true
      else hard++
      continue
    }
    const isAtBreak = tidy.length === 0 || hard > 0 || hasSoft
    if (isAtBreak && isBlank(token)) continue
    if (tidy.length > 0) {
      const count = hard || Number(hasSoft)
      for (let i = 0; i < count; i++) tidy.push(lineBreak(false))
    }
    hard = 0
    hasSoft = false
    tidy.push(token)
  }
  return tidy
}

/** What the reader sees, unlike `textContent`, which has the text of scripts. */
function shownText(tokens: Token[]): string {
  return (tokens as MarkedToken[])
    .map((token) => {
      if (token.type === "text" || token.type === "codespan") return token.text
      return "tokens" in token && token.type !== "image"
        ? shownText(token.tokens ?? [])
        : " "
    })
    .join("")
}

/** The address and name of a Markdown token can hold character references. */
const asSource = (text: string) => text.replaceAll("&", "&amp;")

const plainText = (text: string): Tokens.Text => ({
  type: "text",
  raw: text,
  text,
  escaped: true,
})

const codeSpan = (text: string): Tokens.Codespan => ({
  type: "codespan",
  raw: text,
  text,
})

const paragraph = (tokens: Token[]): Tokens.Paragraph => ({
  type: "paragraph",
  raw: "",
  text: "",
  tokens,
})

function codeOf(element: Element) {
  for (const lineEnd of element.querySelectorAll(`br, ${softBreakTag}`)) {
    lineEnd.replaceWith("\n")
  }
  return (element.textContent ?? "").replace(/\n$/, "")
}

/** Leaves out the space between tags and the comments. */
const contentOf = (element: Element) =>
  [...element.childNodes].filter(
    (node) =>
      node instanceof Element ||
      (node instanceof Text && Boolean(node.data.trim()))
  )

type Wrap = (tokens: Token[]) => Token[]

/** Reads elements as the tokens of Markdown, so that nothing but its components reaches the page. */
class HtmlReader {
  private readonly blockHolders: Set<Element>
  private depth = 0
  private inLink = false
  private inCode = false
  private tokens = 0
  private codeBlocks = 0

  constructor(root: Element) {
    this.blockHolders = findBlockHolders(root)
  }

  get isOverLimit() {
    return this.tokens > maxTokens || this.codeBlocks > maxCodeBlocks
  }

  readBlocks(nodes: Iterable<Node>, wrap: Wrap = (tokens) => tokens): Token[] {
    const blocks: Token[] = []
    let line: Token[] = []
    const endLine = () => {
      const tokens = tidyBreaks(line)
      line = []
      if (tokens.length > 0) blocks.push(paragraph(wrap(tokens)))
    }
    for (const node of nodes) {
      if (node instanceof Element && this.isBlock(node)) {
        endLine()
        blocks.push(...this.readBlock(node, wrap))
      } else {
        this.readInline(node, line)
      }
    }
    endLine()
    return blocks
  }

  private isBlock(element: Element) {
    return blockTags.has(nameOf(element)) || this.blockHolders.has(element)
  }

  private readBlock(element: Element, wrap: Wrap): Token[] {
    if (this.isOverLimit) return []
    this.tokens++
    const name = nameOf(element)
    const { childNodes } = element
    if (/^h[1-6]$/.test(name)) {
      const tokens = wrap(this.readLine(element))
      const depth = Number(name[1])
      return tokens.length > 0
        ? [{ type: "heading", raw: "", text: "", depth, tokens }]
        : []
    }
    if (name === "hr") return [{ type: "hr", raw: "" }]
    if (name === "pre") return [this.readCodeBlock(element)]
    if (element instanceof HTMLTableElement) return this.readTable(element)
    if (formats[name] || name === "a") {
      // A paragraph cannot stand in a line of text, so each takes the format.
      return this.nest(
        () =>
          this.readBlocks(childNodes, (tokens) =>
            wrap(this.formatted(element, tokens))
          ),
        () => this.readBlocks(childNodes, wrap),
        name === "a"
      )
    }
    const unnested = () => this.readBlocks(childNodes, wrap)
    if (mediaTags.has(name)) {
      const address = this.readMediaAddress(element)
      return address.length > 0
        ? [paragraph(wrap(address)), ...unnested()]
        : unnested()
    }
    if (name === "blockquote") {
      return this.nest(
        () => [{ type: "blockquote", raw: "", text: "", tokens: unnested() }],
        unnested
      )
    }
    if (name === "details") {
      return this.nest(() => [this.readDetails(element, wrap)], unnested)
    }
    if (["ul", "ol", "menu", "dir"].includes(name)) {
      return this.nest(() => [this.readList(element, wrap)], unnested)
    }
    return unnested()
  }

  /** Reads what is nested too deep without its frame or format. */
  private nest<T, U>(read: () => T, readFlat: () => U, isLink = false) {
    if (this.depth === maxDepth || (isLink && this.inLink)) return readFlat()
    const outerLink = this.inLink
    this.depth++
    this.inLink ||= isLink
    const result = read()
    this.inLink = outerLink
    this.depth--
    return result
  }

  private readDetails(element: Element, wrap: Wrap): Details {
    const children = [...element.childNodes]
    const summary = children.find(
      (node): node is Element =>
        node instanceof Element && nameOf(node) === "summary"
    )
    return {
      type: "details",
      raw: "",
      summary: summary ? this.readLine(summary) : [],
      tokens: this.readBlocks(
        children.filter((node) => node !== summary),
        wrap
      ),
    }
  }

  private readList(element: Element, wrap: Wrap): Tokens.List {
    const ordered = nameOf(element) === "ol"
    const start = element.getAttribute("start") ?? ""
    return {
      type: "list",
      raw: "",
      ordered,
      start: ordered ? Number(/^\d{1,9}$/.test(start) ? start : 1) : "",
      loose: false,
      items: contentOf(element).map((node) => {
        const isItem = node instanceof Element && nameOf(node) === "li"
        const tokens = this.readBlocks(isItem ? node.childNodes : [node], wrap)
        const [first] = tokens as MarkedToken[]
        return {
          type: "list_item",
          raw: "",
          text: "",
          loose: false,
          task:
            first?.type === "paragraph" && first.tokens[0]?.type === "checkbox",
          tokens,
        }
      }),
    }
  }

  private readTable(table: HTMLTableElement): Token[] {
    const rows = [...table.rows].map((row) =>
      [...row.cells].map((cell): Tokens.TableCell => {
        const align = cell.align.toLowerCase()
        return {
          text: "",
          tokens: this.readLine(cell),
          header: nameOf(cell) === "th",
          align: align === "center" || align === "right" ? align : null,
        }
      })
    )
    const hasHeader = rows[0]?.every((cell) => cell.header)
    const header = (hasHeader && rows.shift()) || []
    const caption = table.caption ? this.readLine(table.caption) : []
    const tokens: Token[] = caption.length > 0 ? [paragraph(caption)] : []
    if (header.length > 0 || rows.length > 0) {
      tokens.push({ type: "table", raw: "", align: [], header, rows })
    }
    return tokens
  }

  private readCodeBlock(element: Element): Tokens.Code {
    this.codeBlocks++
    const className = element.querySelector(":scope > code")?.className ?? ""
    const lang = /(?:^|\s)language-(\S+)/.exec(className)?.[1]
    return { type: "code", raw: "", text: codeOf(element), lang }
  }

  /** Reads an element whose content has to fit in lines of text. */
  private readLine(element: Element) {
    return tidyBreaks(this.readChildren(element))
  }

  private readChildren(element: Element, line: Token[] = []) {
    for (const node of element.childNodes) this.readInline(node, line)
    return line
  }

  /** Adds to the line, because the lines of nested elements would be copied again and again. */
  private readInline(node: Node, line: Token[]) {
    if (this.isOverLimit) return
    this.tokens++
    if (node instanceof Text) {
      const text = node.data.replace(/[ \t\r\n]+/g, " ")
      const isCode = this.inCode && text !== " "
      if (text) line.push(isCode ? codeSpan(text) : plainText(text))
      return
    }
    if (!(node instanceof Element)) return
    const name = nameOf(node)
    if (unreadTags.has(name)) return
    if (name === "br") line.push(lineBreak(false))
    else if (name === softBreakTag) line.push(lineBreak(true))
    else if (name === "img") line.push(this.readImage(node))
    else if (mediaTags.has(name)) {
      const address = this.readMediaAddress(node)
      line.push(lineBreak(true), ...address, lineBreak(true))
      this.readChildren(node, line)
    } else if (node instanceof HTMLInputElement) this.readInput(node, line)
    else if (name === "pre") {
      line.push(lineBreak(true), codeSpan(codeOf(node)), lineBreak(true))
    } else if (codeTags.has(name)) this.readCode(node, line)
    else if (formats[name] || name === "a") {
      this.nest(
        () => line.push(...this.formatted(node, this.readChildren(node))),
        () => this.readChildren(node, line),
        name === "a"
      )
    } else if (blockTags.has(name)) {
      line.push(lineBreak(true))
      this.readChildren(node, line)
      line.push(lineBreak(true))
    } else this.readChildren(node, line)
  }

  private formatted(element: Element, tokens: Token[]): Token[] {
    this.tokens++
    const name = nameOf(element)
    if (name === "a") return this.linkTo(element, tokens)
    return tokens.length > 0
      ? [{ type: formats[name], raw: "", text: "", tokens } as Token]
      : []
  }

  private linkTo(element: Element, tokens: Token[]): Token[] {
    const text = shownText(tokens).trim()
    const href = element.getAttribute("href")?.trim()
    // CTFd makes a link of an address between `<a>` and `</a>`.
    const isAddress = href === undefined && /^https?:\/\/\S+$/i.test(text)
    const address = isAddress ? text : href
    if (!address) return tokens
    return [
      {
        type: "link",
        raw: "",
        href: asSource(address),
        text,
        tokens: tokens.length > 0 ? tokens : [plainText(address)],
      },
    ]
  }

  private readImage(element: Element): Tokens.Image {
    return {
      type: "image",
      raw: "",
      href: asSource(element.getAttribute("src")?.trim() ?? ""),
      title: null,
      text: asSource(element.getAttribute("alt")?.trim() ?? ""),
      tokens: [],
    }
  }

  /** Names the address of what would load from there. */
  private readMediaAddress(element: Element): Token[] {
    const address = (
      element.getAttribute("src") ??
      element.getAttribute("data") ??
      ""
    ).trim()
    if (!address) return []
    const tokens = [plainText(address)]
    if (this.inLink) return tokens
    return [
      { type: "link", raw: "", href: asSource(address), text: address, tokens },
    ]
  }

  private readInput(input: HTMLInputElement, line: Token[]) {
    const startsItem = input.matches(
      "li > input:first-child, li > p:first-child > input:first-child"
    )
    if (startsItem && input.type === "checkbox") {
      line.push({ type: "checkbox", raw: "", checked: input.defaultChecked })
    }
  }

  private readCode(element: Element, line: Token[]) {
    const outer = this.inCode
    this.inCode = true
    this.readChildren(element, line)
    this.inCode = outer
  }
}

const isKnownTag = (name: string) =>
  name === softBreakTag ||
  (/^[a-z][a-z\d]*$/.test(name) &&
    !(document.createElement(name) instanceof HTMLUnknownElement))

const anyTag = /<(\/?)([a-z][^\s/<>]*)([^<>]*)(>?)/gi

/** The places of the tags that nothing closes. */
function findUnclosedTags(html: string) {
  const unclosed = new Set<number>()
  const open = new Map<string, number[]>()
  for (const { 1: slash, 2: name, index } of html.matchAll(anyTag)) {
    const places = open.get(name.toLowerCase()) ?? []
    open.set(name.toLowerCase(), places)
    if (!slash) {
      places.push(index)
      unclosed.add(index)
      continue
    }
    const place = places.pop()
    if (place !== undefined) unclosed.delete(place)
  }
  return unclosed
}

/** Keeps text such as `<your name>` and `<input>`, which a parser takes for a tag. */
function prepareTags(html: string) {
  // The elements of a drawing are not those of HTML.
  const hasDrawing = /<\/(?:svg|math)\s*>/i.test(html)
  const unclosed = findUnclosedTags(html)
  const known = new Map<string, boolean>()

  function isTag(name: string, rest: string, place: number) {
    if (hasDrawing) return true
    const isKnown = known.get(name) ?? isKnownTag(name)
    known.set(name, isKnown)
    if (!isKnown || !unclosed.has(place)) return isKnown
    return openTags.has(name) || rest.includes("=")
  }

  return html.replace(anyTag, (tag, slash, name, rest, end, place) => {
    if (!isTag(name.toLowerCase(), rest, place)) return `&lt;${tag.slice(1)}`
    // The fields of a form replace its own properties, such as `childNodes`.
    return /^form$/i.test(name) ? `<${slash}div${rest}${end}` : tag
  })
}

const hasOtherScheme = (element: Element) =>
  ["href", "src"].some((name) =>
    isUnlinkedAddress(element.getAttribute(name) ?? "")
  )

/** Whether a comment, a script or an attribute has something that the page does not show. */
function hidesContent(root: Element) {
  const comments = document.createNodeIterator(root, NodeFilter.SHOW_COMMENT)
  if (comments.nextNode()) return true
  if (root.querySelector([...unreadTags, "svg", "pre [href]"].join())) {
    return true
  }
  return [...root.querySelectorAll("*")].some(
    (element) =>
      hasOtherScheme(element) ||
      element
        .getAttributeNames()
        .some((name) => !knownAttributes.has(name.toLowerCase()))
  )
}

/** Gives null for a text that would take too long to show. */
export function readHtml(source: string) {
  const html = prepareTags(source)
  if (takesTooLong(html)) return null
  // Another document runs no script and loads nothing. An element outside its tree cannot replace its properties.
  const root = document.implementation.createHTMLDocument().createElement("div")
  root.innerHTML = html
  const hidesSource = hidesContent(root)
  const reader = new HtmlReader(root)
  const tokens = reader.readBlocks(root.childNodes)
  return reader.isOverLimit ? null : { tokens, hidesSource }
}
