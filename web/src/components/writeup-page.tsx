import { useParams } from "react-router"
import { ChallengeLoader } from "@/components/challenge-loader"
import { WriteupContent } from "@/components/writeup-content"

export function WriteupPage() {
  const { challenge: id = "" } = useParams()
  return (
    <ChallengeLoader key={id} challengeId={id}>
      {(challenge, control) => (
        <WriteupContent challenge={challenge} control={control} />
      )}
    </ChallengeLoader>
  )
}
