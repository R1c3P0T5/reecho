import type { Challenge } from "@/api"
import { ChallengeCard } from "@/components/challenge-card"
import { UntrustedText } from "@/components/untrusted-text"

export function BoardCard({ challenge }: { challenge: Challenge }) {
  return (
    <li className="shrink-0">
      <ChallengeCard
        challenge={challenge}
        heading={<UntrustedText>{challenge.name}</UntrustedText>}
      />
    </li>
  )
}
