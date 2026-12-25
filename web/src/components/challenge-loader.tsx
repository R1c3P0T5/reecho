import type { ReactNode } from "react"

import type { FullChallenge } from "@/api"
import { DeletedChallenge } from "@/components/challenge-fieldset"
import { WhenPageLoaded } from "@/components/when-page-loaded"
import { type ChallengeControl, useChallenge } from "@/hooks/use-challenge"

type Props = {
  challengeId: string
  children: (challenge: FullChallenge, control: ChallengeControl) => ReactNode
}

/** Shows its content once the challenge is loaded, also after the challenge is gone. */
export function ChallengeLoader({ challengeId, children }: Props) {
  const control = useChallenge(challengeId)
  return (
    <WhenPageLoaded loaded={control.loaded} onRetry={control.retry}>
      {({ challenge }) => (
        <DeletedChallenge value={control.isDeleted}>
          {children(challenge, control)}
        </DeletedChallenge>
      )}
    </WhenPageLoaded>
  )
}
