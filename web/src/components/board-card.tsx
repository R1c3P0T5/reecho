import { cn } from "cn"
import { memo } from "react"

import type { Challenge, ChallengeState } from "@/api"
import { ActionsMenu } from "@/components/actions-menu"
import { ChallengeCard } from "@/components/challenge-card"
import { ClaimActions } from "@/components/claim-actions"
import { MoveActions } from "@/components/move-actions"
import { UntrustedText } from "@/components/untrusted-text"
import type { DragHandle } from "@/hooks/use-card-drag"
import { cardHandleId } from "@/hooks/use-card-focus"

type Props = {
  challenge: Challenge
  /** Whether it is being dragged. */
  isLifted: boolean
  handle: DragHandle
  onMove: (challenge: Challenge, to: ChallengeState) => void
}

/** Memoized, because a drag renders the board at every column that it crosses. */
export const BoardCard = memo(function BoardCard({
  challenge,
  isLifted,
  handle,
  onMove,
}: Props) {
  return (
    <li className={cn("relative shrink-0", isLifted && "opacity-35")}>
      <ChallengeCard
        challenge={challenge}
        heading={
          // Covers the whole card, which it drags.
          <button
            id={cardHandleId(challenge.id)}
            type="button"
            aria-describedby="card-keys"
            className="min-h-0 min-w-0 cursor-grab select-none text-left outline-none [-webkit-touch-callout:none] after:absolute after:inset-0 after:rounded-md hover:after:border hover:after:border-input focus-visible:after:border-2 focus-visible:after:border-ring"
            onPointerDown={(event) => handle.onPress(event, challenge)}
            onKeyDown={(event) => handle.onKey(event, challenge)}
            onBlur={() => handle.onBlur(challenge)}
          >
            <UntrustedText>{challenge.name}</UntrustedText>
          </button>
        }
      />
      <div className="absolute top-1 right-1 text-muted-foreground max-md:top-0 max-md:right-0">
        <ActionsMenu itemName={challenge.name}>
          <ClaimActions challenge={challenge} />
          <MoveActions
            from={challenge.state}
            onMove={(to) => onMove(challenge, to)}
          />
        </ActionsMenu>
      </div>
    </li>
  )
})
