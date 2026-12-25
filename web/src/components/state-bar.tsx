import { cn } from "cn"

import {
  type ChallengeState,
  challengeStates,
  type ListedCompetition,
} from "@/api"
import { formatList } from "@/i18n/format-list"
import { useLanguage, useText } from "@/i18n/language"

// Closed challenges do not count, so the bar leaves them out.
const segments: [ChallengeState, string][] = [
  ["solved", "bg-solved"],
  ["review", "bg-review"],
  ["doing", "bg-doing"],
  ["stuck", "bg-stuck"],
  ["open", "border border-muted-foreground"],
]

type Props = { states: ListedCompetition["states"]; className?: string }

/** The shares of the challenges by their state. */
export function StateBar({ states, className }: Props) {
  const text = useText()
  const { language } = useLanguage()
  const counts = challengeStates.map(
    (state) => `${text.states[state]} ${states[state]}`
  )
  return (
    <span
      role="img"
      aria-label={formatList(counts, language)}
      className={cn("flex h-1.5 gap-0.5", className)}
    >
      {segments.map(
        ([state, color]) =>
          states[state] > 0 && (
            <span
              key={state}
              className={cn("min-w-1 basis-0 rounded-[1px]", color)}
              style={{ flexGrow: states[state] }}
            />
          )
      )}
    </span>
  )
}
