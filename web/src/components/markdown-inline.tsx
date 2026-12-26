import type { Token, Tokens } from "marked"
import { type ReactNode, useContext } from "react"

import { attachmentImageAddress } from "@/api"
import { ChallengeReference } from "@/components/challenge-reference"
import { EnlargeableImage } from "@/components/enlargeable-image"
import { MentionedText } from "@/components/mentioned-text"
import { SectionLink } from "@/components/section-link"
import { StoredFileLink } from "@/components/stored-file-link"
import { StoredImage } from "@/components/stored-image"
import { TaskState } from "@/components/task-state"
import { WebLink } from "@/components/web-link"
import { type LinkTarget, useLinkTarget } from "@/hooks/use-link-target"
import { SectionAnchors } from "@/hooks/use-section-anchors"
import { useTeamFile } from "@/hooks/use-team-files"
import { useTextPicture } from "@/hooks/use-text-picture"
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
  const anchors = useContext(SectionAnchors)
  const anchor = link.href.startsWith("#") ? link.href.slice(1) : ""
  if (anchors.has(anchor)) {
    return (
      <SectionLink anchor={anchor}>
        <MarkdownInline tokens={link.tokens} inLink />
      </SectionLink>
    )
  }
  const challenge = referencedChallenge(link.href)
  if (!challenge) return <AddressLink link={link} />
  return (
    <ChallengeReference id={challenge}>
      <MarkdownInline tokens={link.tokens} inLink />
    </ChallengeReference>
  )
}

function AddressLink({ link }: { link: Tokens.Link }) {
  const address = link.autolink
    ? link.href
    : decodeCharacterReferences(link.href)
  const outside = useLinkTarget(address)
  const file = useTeamFile(address)
  const target = outside ?? file
  const content = link.autolink ? (
    visibleLines(link.text)
  ) : (
    <MarkdownInline tokens={link.tokens} inLink={!!target} />
  )
  if (!target) return content
  return (
    <TargetLink target={target} text={link.text} inText>
      {content}
    </TargetLink>
  )
}

type TargetLinkProps = {
  target: LinkTarget
  text: string
  inText?: boolean
  children: ReactNode
}

function TargetLink({ target, text, inText, children }: TargetLinkProps) {
  return target instanceof URL ? (
    <WebLink url={target} text={text} inText={inText}>
      {children}
    </WebLink>
  ) : (
    <StoredFileLink file={target} text={text} inText={inText}>
      {children}
    </StoredFileLink>
  )
}

type PictureProps = { image: Tokens.Image; inLink: boolean }

function Picture({ image, inLink }: PictureProps) {
  const address = decodeCharacterReferences(image.href)
  const stored = useTextPicture(address)
  if (stored) {
    return <CopiedPicture image={image} copy={stored} inLink={inLink} />
  }
  return inLink ? (
    <ImageName image={image} />
  ) : (
    <TeamFilePicture image={image} />
  )
}

type CopiedPictureProps = PictureProps & {
  copy: NonNullable<ReturnType<typeof useTextPicture>>
}

/** A picture that is given with the text, such as the copy of one from the organizers. */
function CopiedPicture({ image, copy, inLink }: CopiedPictureProps) {
  const text = useText().markdown
  const address = decodeCharacterReferences(image.href)
  const outside = useLinkTarget(address)
  const file = useTeamFile(address)
  const target = outside ?? file
  const alt = visibleLines(decodeCharacterReferences(image.text))
  const fallback = <ImageName image={image} />
  // The link around it stays the only one.
  if (inLink) {
    return (
      <span
        className="inline-block max-w-full align-top"
        style={{ width: copy.width }}
      >
        <StoredImage
          src={copy.src}
          size={copy}
          alt={alt}
          width="100%"
          fallback={fallback}
        />
      </span>
    )
  }
  return (
    <EnlargeableImage
      key={copy.src}
      src={copy.src}
      name={alt || text.image}
      size={copy}
      alt={alt}
      maxHeight="70dvh"
      fallback={fallback}
      action={
        target && (
          <span>
            <TargetLink target={target} text="">
              {text.originalPicture}
            </TargetLink>
          </span>
        )
      }
    />
  )
}

/** Shows only what this server holds. Loading an image from elsewhere would tell its server who reads the text. */
function TeamFilePicture({ image }: { image: Tokens.Image }) {
  const address = decodeCharacterReferences(image.href)
  const outside = useLinkTarget(address)
  const file = useTeamFile(address)
  const name = <ImageName image={image} />
  const target = outside ?? file
  if (!target) return name
  const link = (
    <TargetLink target={target} text="" inText>
      {name}
    </TargetLink>
  )
  const current = file?.versions.at(-1)
  if (outside || !file || !current?.image) return link
  return (
    <EnlargeableImage
      key={file.id}
      src={attachmentImageAddress(file.id, current.version)}
      name={file.name}
      size={current.image}
      alt={visibleLines(decodeCharacterReferences(image.text))}
      maxHeight="70dvh"
      fallback={link}
    />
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
        return <Picture image={token} inLink={inLink} />
      case "checkbox":
        return <TaskState done={token.checked} />
      default:
        return visibleLines(token.raw)
    }
  })
}
