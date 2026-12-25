import { cn } from "cn"
import { memo, useRef } from "react"
import { Link, useLocation } from "react-router"

import type { BoardChallenge, ChallengeState } from "@/api"
import { fromBoard } from "@/board-address"
import { ActionsMenu } from "@/components/actions-menu"
import { CategoryTooltip } from "@/components/category-tooltip"
import { ChallengeCard } from "@/components/challenge-card"
import { EndWorkItems } from "@/components/end-work-items"
import { MoveActions } from "@/components/move-actions"
import { OwnWorkItems } from "@/components/own-work-items"
import { StartWorkButton } from "@/components/start-work-button"
import { UntrustedText } from "@/components/untrusted-text"
import type { DragHandle } from "@/hooks/use-card-drag"
import { cardHandleId } from "@/hooks/use-card-focus"
import { useOverflow } from "@/hooks/use-overflow"

type Props = {
  challenge: BoardChallenge
  /** Whether it is being dragged. */
  isLifted: boolean
  handle: DragHandle
  onMove: (challenge: BoardChallenge, to: ChallengeState) => void
  onMenuOpenChange: (open: boolean) => void
}

/** Memoized, because a drag renders the board at every column that it crosses. */
export const BoardCard = memo(function BoardCard({
  challenge,
  isLifted,
  handle,
  onMove,
  onMenuOpenChange,
}: Props) {
  const location = useLocation()
  const pill = useRef<HTMLSpanElement>(null)
  const isCut = useOverflow(pill, "width")
  return (
    <li
      className={cn(
        "relative shrink-0",
        // The title ends before the second button.
        "has-data-start-work:[&_h3]:pr-14 max-md:has-data-start-work:[&_h3]:pr-17",
        isLifted && "opacity-35"
      )}
    >
      <ChallengeCard
        challenge={challenge}
        categoryRef={pill}
        heading={
          // The link covers the card, so a focus or pointer on it is one on the pill.
          <CategoryTooltip
            category={challenge.category}
            pill={pill}
            isCut={isCut}
          >
            {/* Covers the whole card, which it drags. */}
            <Link
              id={cardHandleId(challenge.id)}
              to={`/challenges/${challenge.id}`}
              state={fromBoard(location)}
              aria-describedby="card-keys"
              // The browser would drag the address.
              draggable={false}
              className="select-none text-left outline-none [-webkit-touch-callout:none] after:absolute after:inset-0 after:rounded-md hover:after:border hover:after:border-input focus-visible:after:border-2 focus-visible:after:border-ring"
              onPointerDown={(event) => handle.onPress(event, challenge)}
              onKeyDown={(event) => handle.onKey(event, challenge)}
              onBlur={() => handle.onBlur(challenge)}
            >
              <UntrustedText>{challenge.name}</UntrustedText>
            </Link>
          </CategoryTooltip>
        }
      />
      <div className="absolute top-1 right-1 flex text-muted-foreground max-md:top-0 max-md:right-0">
        <StartWorkButton challenge={challenge} />
        <ActionsMenu itemName={challenge.name} onOpenChange={onMenuOpenChange}>
          <OwnWorkItems challenge={challenge} />
          <EndWorkItems challenge={challenge} />
          <MoveActions
            from={challenge.state}
            onMove={(to) => onMove(challenge, to)}
          />
        </ActionsMenu>
      </div>
    </li>
  )
})
