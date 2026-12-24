import type { MarkedToken, Token, Tokens } from "marked"

import { OutsideLink } from "@/components/outside-link"
import { TaskState } from "@/components/task-state"
import { useText } from "@/i18n/language"
import { inOrder } from "@/in-order"
import { visibleLines } from "@/visible-text"

function decodeCharacterReferences(text: string) {
  return text.replace(
    /&(?:#\d{1,7}|#x[\da-f]{1,6}|[a-z][a-z\d]*);/gi,
    (reference) =>
      new DOMParser().parseFromString(reference, "text/html").body.textContent
  )
}

function webAddress(address: string) {
  const url = URL.parse(address)
  return url && /^https?:$/.test(url.protocol) ? url : null
}

function showsHost(text: string, { origin, host }: URL) {
  return [origin, host].some((start) => `${text}/`.startsWith(`${start}/`))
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
    <>
      <OutsideLink url={url}>{content}</OutsideLink>
      {!showsHost(link.text, url) && (
        <span className="text-muted-foreground"> ({url.host})</span>
      )}
    </>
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

type Props = {
  tokens: Token[]
  /** A link cannot contain another one. */
  inLink?: boolean
}

export function MarkdownInline({ tokens, inLink = false }: Props) {
  return inOrder(tokens as MarkedToken[], (token) => {
    switch (token.type) {
      case "text":
        return visibleLines(
          token.escaped ? token.text : decodeCharacterReferences(token.text)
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
