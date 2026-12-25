import { useParams } from "react-router"

import { ChallengeContent } from "@/components/challenge-content"
import { ChallengeLoader } from "@/components/challenge-loader"

export function ChallengePage() {
  const { challenge: id = "" } = useParams()
  return (
    <ChallengeLoader key={id} challengeId={id}>
      {(challenge, control) => (
        <ChallengeContent challenge={challenge} control={control} />
      )}
    </ChallengeLoader>
  )
}
