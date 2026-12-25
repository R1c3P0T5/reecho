import { useParams } from "react-router"

import type { User } from "@/api"
import { DeletedChallenge } from "@/components/challenge-fieldset"
import { CompetitionFrame } from "@/components/competition-frame"
import { WriteupContent } from "@/components/writeup-content"
import { useChallenge } from "@/hooks/use-challenge"

type Props = { user: User; onLeave: () => void }

export function WriteupPage({ user, onLeave }: Props) {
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
        <DeletedChallenge value={control.isDeleted}>
          <WriteupContent
            key={challenge.id}
            competition={competition}
            challenge={challenge}
            control={control}
          />
        </DeletedChallenge>
      )}
    </CompetitionFrame>
  )
}
