import { ChevronDownIcon } from "lucide-react"
import { useId, useMemo, useState } from "react"

import { CodeBlock } from "@/components/code-block"
import { MarkdownText } from "@/components/markdown"
import { Button } from "@/components/ui/button"
import { useText } from "@/i18n/language"
import { readOrganizerText } from "@/read-organizer-text"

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
          <span className="text-[13px] text-muted-foreground">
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
  /** Tells this text from the others on the page. */
  name: string
  children: string
  /** The level of the heading that the text belongs to. */
  headingsBelow: number
}

/** A description or a hint, which can have HTML in it. */
export function OrganizerText({ name, children, headingsBelow }: Props) {
  const { tokens, differsFromSource, hidesContent } = useMemo(
    () => readOrganizerText(children),
    [children]
  )
  return (
    <div className="min-w-0">
      <MarkdownText
        source={children}
        tokens={tokens}
        headingsBelow={headingsBelow}
      />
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
