import { useParams } from "react-router"

import type { User } from "@/api"
import { ChallengeContent } from "@/components/challenge-content"
import { CompetitionFrame } from "@/components/competition-frame"
import { useChallenge } from "@/hooks/use-challenge"

type Props = { user: User; onLeave: () => void }

export function ChallengePage({ user, onLeave }: Props) {
  const { challenge: id = "" } = useParams()
  const control = useChallenge(id)
  return (
    <CompetitionFrame
      user={user}
      onLeave={onLeave}
      loaded={control.loaded}
      onRetry={control.retry}
    >
      {({ challenge, competition }) => (
        <ChallengeContent
          key={challenge.id}
          competition={competition}
          challenge={challenge}
          control={control}
        />
      )}
    </CompetitionFrame>
  )
}
