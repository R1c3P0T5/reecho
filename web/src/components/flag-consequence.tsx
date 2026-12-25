import type { ChallengeState } from "@/api"
import { useText } from "@/i18n/language"

type Props = {
  /** The state of the challenge now. */
  current: ChallengeState
  next: ChallengeState
}

/** Tells what a change of a flag does to its challenge. */
export function FlagConsequence({ current, next }: Props) {
  const text = useText()
  const state = text.states[next]
  return (
    <p>
      {current === next
        ? text.challengeStaysIn(state)
        : text.challengeMovesTo(state)}
    </p>
  )
}
