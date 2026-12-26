import type { Challenge, ChallengeChange } from "@/api"
import { ChallengeLink } from "@/components/challenge-link"
import { StateLabel } from "@/components/state-label"
import { TimeSince } from "@/components/time-since"
import { useText } from "@/i18n/language"

const countedEvents = {
  findings: ["finding_added"],
  verdicts: ["finding_judged"],
  flags: ["flag_added"],
  flagJudgments: ["flag_judged"],
  announcements: ["announcement_added"],
  comments: ["commented"],
  claims: ["claimed"],
  edits: [
    "challenge_updated",
    "finding_edited",
    "writeup_updated",
    "writeup_author_changed",
    "writeup_completed",
    "writeup_reopened",
    "verdict_undone",
    "announcement_edited",
    "announcement_deleted",
    "assigned",
    "unassigned",
  ],
} as const

type Kind = keyof typeof countedEvents
const kinds = Object.keys(countedEvents) as Kind[]

type Props = { challenge: Challenge; change: ChallengeChange }

export function ChangedChallenge({ challenge, change }: Props) {
  const text = useText()
  const { from_state, counts, last_event } = change
  const summary = kinds.flatMap((kind) => {
    const count = countedEvents[kind].reduce(
      (sum, type) => sum + (counts[type] ?? 0),
      0
    )
    return count > 0 ? text.dashboard.changeCounts[kind](count) : []
  })
  const isMoved = from_state !== null && from_state !== challenge.state

  return (
    <li className="flex flex-col gap-1 py-2">
      <div className="flex items-baseline justify-between gap-4">
        <ChallengeLink challenge={challenge} />
        <span className="shrink-0 supporting-text text-muted-foreground">
          <TimeSince time={last_event.at} phrase={text.dashboard.ago} />
        </span>
      </div>
      <p className="flex flex-wrap gap-x-2 supporting-text text-muted-foreground">
        {from_state === null && (
          <span className="shrink-0 text-foreground">
            {text.dashboard.isNew}
          </span>
        )}
        {isMoved && (
          <>
            <StateLabel state={from_state} />
            <span className="shrink-0">{text.dashboard.movedTo}</span>
          </>
        )}
        <StateLabel state={challenge.state} />
        <span className="wrap-anywhere min-w-0">
          {summary.join(text.listSeparator)}
        </span>
      </p>
    </li>
  )
}
