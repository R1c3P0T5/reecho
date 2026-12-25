import type { Token, Tokens } from "marked"

import { LinkedText } from "@/components/linked-text"
import { OutsideLink } from "@/components/outside-link"
import { TaskState } from "@/components/task-state"
import { WebLink } from "@/components/web-link"
import { useText } from "@/i18n/language"
import { inOrder } from "@/in-order"
import type { TextToken } from "@/some-token"
import { visibleLines } from "@/visible-text"
import { webAddress } from "@/web-address"

const characterReference = /&(?:#\d{1,7}|#x[\da-f]{1,6}|[a-z][a-z\d]*);/gi

function parseReferences(references: string[]) {
  const page = new DOMParser().parseFromString(
    references.map((reference) => `<b>${reference}</b>`).join(""),
    "text/html"
  )
  return [...page.body.children].map((element) => element.textContent)
}

/** Parses all references at once, because a page for each takes seconds in a long address. */
function decodeCharacterReferences(text: string) {
  const references = (text.match(characterReference) ?? []).filter(
    (reference) => reference !== "&amp;"
  )
  const decoded = references.length > 0 ? parseReferences(references) : []
  let next = 0
  return text.replace(characterReference, (reference) =>
    reference === "&amp;" ? "&" : decoded[next++]
  )
}

function Link({ link }: { link: Tokens.Link }) {
  const url = webAddress(
    link.autolink ? link.href : decodeCharacterReferences(link.href)
  )
  const content = link.autolink ? (
    visibleLines(link.text)
  ) : (
    <MarkdownInline tokens={link.tokens} inLink={url !== null} />
  )
  if (!url) return content
  return (
    <WebLink url={url} text={link.text}>
      {content}
    </WebLink>
  )
}

/** Loading the image would tell its server who reads the text. */
function ImageLink({ image }: { image: Tokens.Image }) {
  const url = webAddress(decodeCharacterReferences(image.href))
  if (!url) return <ImageName image={image} />
  return (
    <>
      <OutsideLink url={url}>
        <ImageName image={image} />
      </OutsideLink>
      <span className="text-muted-foreground"> ({url.host})</span>
    </>
  )
}

function ImageName({ image }: { image: Tokens.Image }) {
  const text = useText().markdown
  const name = visibleLines(decodeCharacterReferences(image.text))
  return name ? text.imageNamed(name) : text.image
}

function PlainText({ text, inLink }: { text: string; inLink: boolean }) {
  return inLink ? text : <LinkedText>{text}</LinkedText>
}

type Props = {
  tokens: Token[]
  /** A link cannot contain another one. */
  inLink?: boolean
}

export function MarkdownInline({ tokens, inLink = false }: Props) {
  return inOrder(tokens as TextToken[], (token) => {
    switch (token.type) {
      case "text":
        return (
          <PlainText
            text={visibleLines(
              token.escaped ? token.text : decodeCharacterReferences(token.text)
            )}
            inLink={inLink}
          />
        )
      case "escape":
        return visibleLines(token.text)
      case "strong":
        return (
          <strong className="font-semibold">
            <MarkdownInline tokens={token.tokens} inLink={inLink} />
          </strong>
        )
      case "em":
        return (
          <em>
            <MarkdownInline tokens={token.tokens} inLink={inLink} />
          </em>
        )
      case "del":
        return (
          <del>
            <MarkdownInline tokens={token.tokens} inLink={inLink} />
          </del>
        )
      case "u":
      case "sub":
      case "sup": {
        const Tag = token.type
        return (
          <Tag>
            <MarkdownInline tokens={token.tokens} inLink={inLink} />
          </Tag>
        )
      }
      case "codespan":
        return (
          <code className="rounded-sm bg-foreground/8 px-1 py-px font-mono text-[0.93em]">
            {visibleLines(token.text)}
          </code>
        )
      case "br":
        return <br />
      case "link":
        return <Link link={token} />
      case "image":
        return inLink ? (
          <ImageName image={token} />
        ) : (
          <ImageLink image={token} />
        )
      case "checkbox":
        return <TaskState done={token.checked} />
      default:
        return visibleLines(token.raw)
    }
  })
}
