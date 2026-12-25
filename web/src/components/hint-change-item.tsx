import type { Hint } from "@/api"
import { ChangedText } from "@/components/changed-text"
import { Markdown } from "@/components/markdown"
import { UntrustedText } from "@/components/untrusted-text"
import { ValueChange } from "@/components/value-change"
import { useText } from "@/i18n/language"
import { parseOrganizerText } from "@/read-organizer-text"
import type { HintChange } from "@/revision-changes"

/** What happened to a hint. A new one shows its content to read. */
export function HintChangeItem({ change }: { change: HintChange }) {
  const text = useText()
  const { before, after } = change
  const titleOf = (hint?: Hint) => hint?.title ?? ""
  const isKept = before && after
  return (
    <li className="flex flex-col gap-1">
      <p className="wrap-anywhere flex flex-wrap items-baseline gap-x-3">
        {isKept && before.title !== after.title ? (
          <ValueChange from={before.title} to={after.title} />
        ) : (
          <UntrustedText>{titleOf(after) || titleOf(before)}</UntrustedText>
        )}
        {!isKept && (
          <span className="supporting-text text-muted-foreground">
            {text.challengeVersions[after ? "added" : "removed"]}
          </span>
        )}
        {isKept && before.cost !== after.cost && (
          <span className="supporting-text text-muted-foreground tabular-nums">
            {text.labelled(text.challengeVersions.hintCost)}
            <ValueChange from={before.cost} to={after.cost} />
          </span>
        )}
      </p>
      {!before && after && <HintContent content={after.content} />}
      {typeof before?.content === "string" &&
        typeof after?.content === "string" &&
        before.content !== after.content && (
          <ChangedText before={before.content} after={after.content} />
        )}
    </li>
  )
}

function HintContent({ content }: { content: string | null }) {
  const text = useText().challengeHints
  return content === null ? (
    <p className="text-muted-foreground">{text.notUnlocked}</p>
  ) : (
    <Markdown parse={parseOrganizerText} headingsBelow={3}>
      {content}
    </Markdown>
  )
}
