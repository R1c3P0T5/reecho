import type { Ref } from "react"

import type { BoardChallenge } from "@/api"
import { ChallengeCard } from "@/components/challenge-card"
import { UntrustedText } from "@/components/untrusted-text"

type Props = {
  ref: Ref<HTMLDivElement>
  challenge: BoardChallenge
  /** Where the pointer picked it up. */
  from: DOMRect
}

/** The copy of a card that follows the pointer. */
export function DraggedCard({ ref, challenge, from }: Props) {
  return (
    <div
      ref={ref}
      aria-hidden="true"
      data-dragged-card
      style={{ left: from.left, top: from.top, width: from.width }}
      className="pointer-events-none fixed z-40 rounded-md shadow-xl *:border-foreground *:floating-popover"
    >
      <ChallengeCard
        challenge={challenge}
        heading={<UntrustedText>{challenge.name}</UntrustedText>}
      />
    </div>
  )
}
