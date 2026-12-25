import { cn } from "cn"
import { memo, useRef } from "react"
import { Link, useLocation } from "react-router"

import type { BoardChallenge } from "@/api"
import { fromBoard } from "@/board-address"
import { CategoryTooltip } from "@/components/category-tooltip"
import { ChallengeCard } from "@/components/challenge-card"
import { UntrustedText } from "@/components/untrusted-text"
import type { DragHandle } from "@/hooks/use-card-drag"
import { cardHandleId } from "@/hooks/use-card-focus"
import { useOverflow } from "@/hooks/use-overflow"
import { useHasUnseenState } from "@/hooks/use-seen-states"

type Props = {
  challenge: BoardChallenge
  /** Whether it is being dragged. */
  isLifted: boolean
  handle: DragHandle
}

/** Memoized, because a drag renders the board at every column that it crosses. */
export const BoardCard = memo(function BoardCard({
  challenge,
  isLifted,
  handle,
}: Props) {
  const location = useLocation()
  const pill = useRef<HTMLSpanElement>(null)
  const isCut = useOverflow(pill, "width")
  const hasUnseenState = useHasUnseenState(challenge.id)
  return (
    <li className={cn("relative shrink-0", isLifted && "opacity-35")}>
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
              aria-describedby={
                hasUnseenState ? "card-unseen card-keys" : "card-keys"
              }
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
    </li>
  )
})
