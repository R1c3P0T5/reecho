import { ChevronDownIcon } from "lucide-react"
import type { Token } from "marked"
import { type ReactNode, useId, useMemo, useState } from "react"

import { challengePictureAddress, type FullChallenge } from "@/api"
import { CodeBlock } from "@/components/code-block"
import { MarkdownText } from "@/components/markdown"
import { Button } from "@/components/ui/button"
import { useCTFdChallengesAddress } from "@/hooks/use-ctfd-challenges-address"
import { RelativeTargets } from "@/hooks/use-link-target"
import { TextPictures } from "@/hooks/use-text-picture"
import { useText } from "@/i18n/language"
import { readOrganizerText } from "@/read-organizer-text"
import { someToken } from "@/some-token"
import { isRelativeAddress } from "@/web-address"

const hasRelativeLink = (tokens: Token[]) =>
  someToken(
    tokens,
    (token) =>
      (token.type === "link" || token.type === "image") &&
      isRelativeAddress(token.href)
  )

type RelativeLinksProps = { challenge: FullChallenge; children: ReactNode }

function RelativeLinks({ challenge, children }: RelativeLinksProps) {
  const page = useCTFdChallengesAddress(challenge.competition)
  const files = challenge.attachments
  const targets = useMemo(() => ({ files, page }), [files, page])
  return <RelativeTargets value={targets}>{children}</RelativeTargets>
}

type OrganizerSourceProps = {
  name: string
  source: string
  hidesContent: boolean
}

/** The text as the organizers wrote it, on request: a clue can be in what the page leaves out. */
function OrganizerSource({ name, source, hidesContent }: OrganizerSourceProps) {
  const text = useText().markdown
  const sourceId = useId()
  const [isShown, setIsShown] = useState(false)
  return (
    <div className="mt-2 flex min-w-0 flex-col gap-2">
      <div className="flex flex-wrap items-center gap-x-2">
        <Button
          variant="ghost"
          size="sm"
          aria-label={
            isShown ? text.hideSourceOf(name) : text.viewSourceOf(name)
          }
          aria-expanded={isShown}
          aria-controls={isShown ? sourceId : undefined}
          className="-ml-2.5 text-muted-foreground aria-expanded:bg-transparent max-md:min-h-10"
          onClick={() => setIsShown(!isShown)}
        >
          {isShown ? text.hideSource : text.viewSource}
          <ChevronDownIcon
            data-icon="inline-end"
            className="in-aria-expanded:rotate-180"
          />
        </Button>
        {hidesContent && (
          <span className="supporting-text text-muted-foreground">
            {text.sourceHasMore}
          </span>
        )}
      </div>
      {isShown && (
        <div
          id={sourceId}
          className="[&_pre]:wrap-anywhere [&_pre]:whitespace-pre-wrap"
        >
          <CodeBlock code={source} />
        </div>
      )}
    </div>
  )
}

type Props = {
  challenge: FullChallenge
  /** Tells this text from the others on the page. */
  name: string
  children: string
  /** The level of the heading that the text belongs to. */
  headingsBelow: number
}

/** A description or a hint, which can have HTML in it. */
export function OrganizerText({
  challenge,
  name,
  children,
  headingsBelow,
}: Props) {
  const { tokens, differsFromSource, hidesContent } = useMemo(
    () => readOrganizerText(children),
    [children]
  )
  const needsTargets = useMemo(() => hasRelativeLink(tokens), [tokens])
  const pictures = useMemo(
    () =>
      challenge.pictures.map((picture) => ({
        ...picture,
        src: challengePictureAddress(challenge.id, picture.sha256),
      })),
    [challenge.id, challenge.pictures]
  )
  const text = (
    <MarkdownText
      source={children}
      tokens={tokens}
      headingsBelow={headingsBelow}
    />
  )
  return (
    <div className="min-w-0">
      <TextPictures value={pictures}>
        {needsTargets ? (
          <RelativeLinks challenge={challenge}>{text}</RelativeLinks>
        ) : (
          text
        )}
      </TextPictures>
      {differsFromSource && (
        <OrganizerSource
          key={children}
          name={name}
          source={children}
          hidesContent={hidesContent}
        />
      )}
    </div>
  )
}
