import type { Token, Tokens } from "marked"

import { parseMarkdown } from "@/parse-markdown"
import {
  asPlainText,
  fileAddress,
  fileLink,
  filePicture,
} from "@/writeup-reference"

/** An address of a picture or file in a Markdown text. */
export type Address = {
  target: string
  isPicture: boolean
  /** The part of the text that changes when the address leads to a team file. */
  start: number
  end: number
  /** What that part becomes. */
  leadingTo: (name: string) => string
}

type Range = { start: number; end: number }

const pictureName = /\.(png|jpe?g|gif|webp|svg|bmp|avif)$/i

/** The destination at the end of an inline link or picture, not that of a picture inside its label. */
const destination =
  /^[\s\S]*\]\(\s*(<(?:\\.|[^<>\n\\])*>|[^\s]*?)(?:\s+(?:"[^"]*"|'[^']*'|\([^)]*\)))?\s*\)$/d

const definition = /^ {0,3}\[(?:\\.|[^\]\\])+\]:\s*(<[^<>\n]*>|\S+)/d

const embed = /!\[\[([^[\]|\n\\]+)(?:\\?\|[^[\]\n]*)?\]\]/g

const imageTag = /<img\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi

// What may stand around a picture that is all of its block.
const openingTags = /^(?:\s*<(?:p|div|a)\b[^>]*>)*\s*$/i
const closingTags = /^(?:\s*<\/(?:p|div|a)\s*>)*\s*$/i

function children(token: Token): Token[] | undefined {
  if (token.type === "list") return (token as Tokens.List).items
  if (token.type === "table") {
    const { header, rows } = token as Tokens.Table
    return [header, ...rows].flat().flatMap((cell) => cell.tokens)
  }
  return "tokens" in token ? token.tokens : undefined
}

/**
 * Marked tells no positions, so each token is searched for after the one before it.
 * Line by line, because a block in a list or quote has lost the start of its lines.
 */
function readTokens(source: string) {
  const links: {
    token: Tokens.Link | Tokens.Image | Tokens.Def
    at: number
  }[] = []
  const code: Range[] = []
  const html: Range[] = []
  let cursor = 0

  function pass(raw: string): Range {
    let start = -1
    for (const line of raw.split("\n")) {
      const part = line.trim()
      const at = part ? source.indexOf(part, cursor) : -1
      if (at < 0) continue
      if (start < 0) start = at
      cursor = at + part.length
    }
    return { start: start < 0 ? cursor : start, end: cursor }
  }

  function walk(tokens: Token[]) {
    for (const token of tokens) {
      if (token.type === "link" || token.type === "image") {
        const at = source.indexOf(token.raw, cursor)
        if (at < 0) continue
        links.push({ token: token as Tokens.Link | Tokens.Image, at })
        cursor = at + 1
        walk(children(token) ?? [])
        cursor = at + token.raw.length
      } else if (token.type === "def") {
        const { start } = pass(token.raw)
        links.push({ token: token as Tokens.Def, at: start })
      } else if (token.type === "code" || token.type === "codespan") {
        code.push(pass(token.raw))
      } else if (token.type === "html") {
        html.push(pass(token.raw))
      } else {
        const inner = children(token)
        if (inner) walk(inner)
        else pass(token.raw)
      }
    }
  }

  walk(parseMarkdown(source))
  return { links, code, html }
}

const isWithin = (at: number, ranges: Range[]) =>
  ranges.some(({ start, end }) => at >= start && at < end)

function linkAddress(
  token: Tokens.Link | Tokens.Image | Tokens.Def,
  at: number,
  source: string
): Address | undefined {
  const isDefinition = token.type === "def"
  // A definition gives its destination only for this pattern, and a link may be bare or name a definition.
  const found = (isDefinition ? definition : destination).exec(
    isDefinition ? source.slice(at) : token.raw
  )
  if (!found) return
  const [from, to] = found.indices?.[1] ?? [0, 0]
  return {
    target: token.href.replace(/^<|>$/g, ""),
    isPicture:
      token.type === "image" || (isDefinition && pictureName.test(token.href)),
    start: at + from,
    end: at + to,
    leadingTo: fileAddress,
  }
}

function tagAddress(tag: string, at: Range): Address | undefined {
  // A document of its own loads nothing.
  const image = new DOMParser()
    .parseFromString(tag, "text/html")
    .querySelector("img")
  const target = image?.getAttribute("src")
  if (!target) return
  const alt = (image?.getAttribute("alt") ?? "")
    .replace(/\s+/g, " ")
    .replaceAll("`", "'")
  return {
    target,
    isPicture: true,
    ...at,
    leadingTo: (name) =>
      alt ? `![${asPlainText(alt)}](${fileAddress(name)})` : filePicture(name),
  }
}

/** The addresses in the order of the text. Those in code are not addresses. */
export function findAddresses(source: string): Address[] {
  const { links, code, html } = readTokens(source)
  const found = links.map(({ token, at }) => linkAddress(token, at, source))
  for (const { start, end } of html) {
    const block = source
      .slice(start, end)
      .replace(/<!--[\s\S]*?(-->|$)/g, (comment) => " ".repeat(comment.length))
    const tags = [...block.matchAll(imageTag)]
    for (const { 0: tag, index } of tags) {
      // Markdown inside HTML would show as text, so such a block is replaced whole.
      const isAlone =
        tags.length === 1 &&
        openingTags.test(block.slice(0, index)) &&
        closingTags.test(block.slice(index + tag.length))
      const from = start + index
      found.push(
        tagAddress(
          tag,
          isAlone ? { start, end } : { start: from, end: from + tag.length }
        )
      )
    }
  }
  // Obsidian
  for (const match of source.matchAll(embed)) {
    const target = match[1].trim()
    // Without an ending it embeds a note.
    if (!/\.[a-z\d]+$/i.test(target)) continue
    if (isWithin(match.index, code) || isWithin(match.index, html)) continue
    const isPicture = pictureName.test(target)
    found.push({
      target,
      isPicture,
      start: match.index,
      end: match.index + match[0].length,
      leadingTo: (name) => (isPicture ? filePicture : fileLink)(name),
    })
  }
  return found
    .filter((address) => address !== undefined)
    .sort((one, other) => one.start - other.start)
}

/** Changes the addresses that `nameOf` knows a team file for, and nothing else. */
export function withTeamFiles(
  source: string,
  nameOf: (address: Address) => string | undefined
) {
  let result = ""
  let done = 0
  for (const address of findAddresses(source)) {
    const name = nameOf(address)
    if (name === undefined || address.start < done) continue
    result += source.slice(done, address.start) + address.leadingTo(name)
    done = address.end
  }
  return result + source.slice(done)
}

/** HackMD writes a size behind an address, with which the text has no picture at all. */
export function withoutPictureSizes(source: string) {
  const { code } = readTokens(source)
  return source.replace(
    /(!\[[^\]\n]*\]\([^)\n]*?)[ \t]+=\d*x\d*(?=\))/g,
    (match, picture, at) => (isWithin(at, code) ? match : picture)
  )
}
