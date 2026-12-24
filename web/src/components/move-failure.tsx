import type { ChallengeState, RequestError } from "@/api"
import { ChallengeNotice } from "@/components/challenge-notice"
import { describeFailure } from "@/i18n/describe-failure"
import { useText } from "@/i18n/language"

type Props = {
  challengeName: string
  /** Unset once the challenge is deleted. */
  currentState?: ChallengeState
  failure: RequestError
  onDismiss: () => void
}

export function MoveFailure({
  challengeName,
  currentState,
  failure,
  onDismiss,
}: Props) {
  const text = useText()

  function describe() {
    if (!currentState) return text.challengeDeleted
    if (failure.code === "state_changed") {
      return text.movedByOthers(text.states[currentState])
    }
    return `${text.notMoved} ${describeFailure(failure, text)}`
  }

  return (
    <ChallengeNotice
      challengeName={challengeName}
      message={describe()}
      onDismiss={onDismiss}
    />
  )
}
