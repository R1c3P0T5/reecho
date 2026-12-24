import { type Challenge, isGone, type RequestError } from "@/api"
import { ChallengeNotice } from "@/components/challenge-notice"
import { describeFailure } from "@/i18n/describe-failure"
import { useText } from "@/i18n/language"

type Props = {
  /** The challenge as the user saw it. */
  challenge: Challenge
  /** The challenge as the page has it now. */
  latest?: Challenge
  failure: RequestError
  onDismiss: () => void
}

export function MoveFailure({ challenge, latest, failure, onDismiss }: Props) {
  const text = useText()

  function describe() {
    if (!latest || isGone(failure)) return text.challengeDeleted
    // The state is still the old one when the page could not be refreshed.
    if (failure.code === "state_changed" && latest.state !== challenge.state) {
      return text.movedByOthers(text.states[latest.state])
    }
    return text.sentences(text.notMoved, describeFailure(failure, text))
  }

  return (
    <ChallengeNotice
      challengeName={challenge.name}
      message={describe()}
      onDismiss={onDismiss}
    />
  )
}
