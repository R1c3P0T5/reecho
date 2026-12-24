import { cn } from "cn"

import type { BoardChallenge } from "@/api"
import { ChallengeCard } from "@/components/challenge-card"
import { stateColor } from "@/components/state-label"
import { UntrustedText } from "@/components/untrusted-text"

/** Marks where the card lands, at the size of the card. */
export function DropPlaceholder({ challenge }: { challenge: BoardChallenge }) {
  return (
    <li
      aria-hidden="true"
      className={cn(
        "shrink-0 rounded-md bg-current/14 outline outline-current -outline-offset-1 *:invisible",
        stateColor[challenge.state]
      )}
    >
      <ChallengeCard
        challenge={challenge}
        heading={<UntrustedText>{challenge.name}</UntrustedText>}
      />
    </li>
  )
}
