import type { Token, Tokens } from "marked"
import type { ReactNode } from "react"

import { ChallengeReference } from "@/components/challenge-reference"
import { MentionedText } from "@/components/mentioned-text"
import { StoredFileLink } from "@/components/stored-file-link"
import { TaskState } from "@/components/task-state"
import { WebLink } from "@/components/web-link"
import { type LinkTarget, useLinkTarget } from "@/hooks/use-link-target"
import { useText } from "@/i18n/language"
import { inOrder } from "@/in-order"
import { referencedChallenge } from "@/references"
import type { TextToken } from "@/some-token"
import { visibleLines } from "@/visible-text"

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
  const challenge = referencedChallenge(link.href)
  if (!challenge) return <AddressLink link={link} />
  return (
    <ChallengeReference id={challenge}>
      <MarkdownInline tokens={link.tokens} inLink />
    </ChallengeReference>
  )
}

function AddressLink({ link }: { link: Tokens.Link }) {
  const target = useLinkTarget(
    link.autolink ? link.href : decodeCharacterReferences(link.href)
  )
  const content = link.autolink ? (
    visibleLines(link.text)
  ) : (
    <MarkdownInline tokens={link.tokens} inLink={target !== null} />
  )
  if (!target) return content
  return (
    <TargetLink target={target} text={link.text}>
      {content}
    </TargetLink>
  )
}

type TargetLinkProps = { target: LinkTarget; text: string; children: ReactNode }

function TargetLink({ target, text, children }: TargetLinkProps) {
  return target instanceof URL ? (
    <WebLink url={target} text={text}>
      {children}
    </WebLink>
  ) : (
    <StoredFileLink file={target} text={text}>
      {children}
    </StoredFileLink>
  )
}

/** Loading the image would tell its server who reads the text. */
function ImageLink({ image }: { image: Tokens.Image }) {
  const target = useLinkTarget(decodeCharacterReferences(image.href))
  if (!target) return <ImageName image={image} />
  return (
    <TargetLink target={target} text="">
      <ImageName image={image} />
    </TargetLink>
  )
}

function ImageName({ image }: { image: Tokens.Image }) {
  const text = useText().markdown
  const name = visibleLines(decodeCharacterReferences(image.text))
  return name ? text.imageNamed(name) : text.image
}

function PlainText({ text, inLink }: { text: string; inLink: boolean }) {
  return inLink ? text : <MentionedText>{text}</MentionedText>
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
