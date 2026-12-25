import { cn } from "cn"
import { type ReactNode, useEffect, useRef, useState } from "react"

import {
  type BoardChallenge,
  type ChallengeState,
  challengeStates,
} from "@/api"
import { challengesIn } from "@/board-order"
import { withShownState } from "@/claims"
import { BoardCard } from "@/components/board-card"
import { BoardColumn } from "@/components/board-column"
import { CollapsedColumn } from "@/components/collapsed-column"
import { DraggedCard } from "@/components/dragged-card"
import { DropPlaceholder } from "@/components/drop-placeholder"
import { MoveDialogs } from "@/components/move-dialogs"
import { OthersMoves } from "@/components/others-moves"
import { StateTabs } from "@/components/state-tabs"
import type { BoardView } from "@/hooks/use-board-view"
import { useCardDrag } from "@/hooks/use-card-drag"
import {
  cardHandleId,
  cardOrHeading,
  useCardFocus,
} from "@/hooks/use-card-focus"
import { useCardLanding } from "@/hooks/use-card-landing"
import {
  collapseButtonId,
  useColumnCollapse,
} from "@/hooks/use-column-collapse"
import { useCompetition } from "@/hooks/use-competition"
import { useFrozenValue } from "@/hooks/use-frozen-value"
import { useKeptScroll } from "@/hooks/use-kept-scroll"
import { useMoves } from "@/hooks/use-moves"
import { useOverflow } from "@/hooks/use-overflow"
import { useText } from "@/i18n/language"
import { serverNow } from "@/server-clock"
import { visibleText } from "@/visible-text"

type Props = {
  challenges: BoardChallenge[]
  /** Those that the filter lets through. */
  matching: BoardChallenge[]
  view: BoardView
  onMove: (
    challenge: BoardChallenge,
    to: ChallengeState,
    note?: string
  ) => Promise<void>
  /** Shown in place of the columns when there are no challenges. */
  whenEmpty: ReactNode
}

export function BoardColumns({
  challenges: all,
  matching,
  view,
  onMove,
  whenEmpty,
}: Props) {
  const text = useText()
  const { competition, board } = useCompetition()
  const { drag, draggedCard, handle } = useCardDrag(drop)
  const beforeDrag = useFrozenValue(matching, drag !== undefined)
  // The held card stays as it was picked up, which the drop compares with.
  const held = beforeDrag.find(({ id }) => id === drag?.challengeId)
  const challenges = held
    ? [...matching.filter(({ id }) => id !== held.id), held]
    : matching
  const { shownState, show, follow } = view
  const { isCollapsed, toggle } = useColumnCollapse()
  const [outcome, setOutcome] = useState("")
  const columns = useRef<HTMLElement>(null)
  const scrollsSideways = useOverflow(columns, "width")
  useKeptScroll(columns, "columns")
  // The focus scrolls the card into view first.
  const { focusCard } = useCardFocus()
  const { landCard } = useCardLanding()
  const { requestMove, refuseMove, ...moves } = useMoves(all, move)

  const find = (id?: string) => challenges.find((each) => each.id === id)
  const dragged = find(drag?.challengeId)
  const target =
    dragged && drag?.over !== dragged.state ? drag?.over : undefined

  async function move(
    challenge: BoardChallenge,
    to: ChallengeState,
    note?: string
  ) {
    const { id } = challenge
    follow(id)
    focusCard(id)
    landCard(id)
    try {
      await onMove(challenge, to, note)
      show(to)
      setOutcome(text.cardMoved(visibleText(challenge.name), text.states[to]))
    } catch (error) {
      const focused = document.activeElement
      const places = [cardHandleId(id), collapseButtonId(to)]
      if (focused === document.body || places.includes(focused?.id ?? "")) {
        focusCard(id)
      }
      throw error
    }
  }

  /** `held` is the card as it was picked up, which the board has shown since. */
  function startMove(held: BoardChallenge, to: ChallengeState) {
    setOutcome("")
    const latest = all.find(({ id }) => id === held.id) ?? held
    if (latest.state === to) return
    // A claim that ran out meanwhile is no change by somebody else.
    if (latest.state !== withShownState(held, serverNow()).state) {
      return refuseMove(held)
    }
    return requestMove(latest, to)
  }

  function drop(id: string, to?: ChallengeState) {
    const challenge = find(id)
    if (!challenge) return
    if (draggedCard.current) {
      landCard(id, draggedCard.current.getBoundingClientRect())
    }
    if (to && to !== challenge.state) return startMove(challenge, to)
    setOutcome(text.cardReturned(visibleText(challenge.name)))
  }

  function cardsIn(state: ChallengeState) {
    if (!dragged || target !== state) return challengesIn(state, challenges)
    const moved = {
      ...dragged,
      state,
      state_since: new Date(serverNow()).toISOString(),
    }
    const others = challenges.filter(({ id }) => id !== dragged.id)
    return challengesIn(state, [...others, moved])
  }

  // The arrow keys reach columns that are scrolled out of view.
  const keyboardTarget = drag?.origin ? undefined : target
  useEffect(() => {
    if (!keyboardTarget) return
    columns.current
      ?.querySelector(`[data-drop-state="${keyboardTarget}"]`)
      ?.scrollIntoView({ block: "nearest", inline: "nearest" })
  }, [keyboardTarget])

  return (
    <>
      <p id="card-keys" className="sr-only">
        {text.cardKeys}
      </p>
      {/* Read only where a card refers to it. */}
      <p id="card-unseen" hidden>
        {text.unseenState}
      </p>
      <p aria-live="assertive" className="sr-only">
        {dragged
          ? text.cardLifted(
              visibleText(dragged.name),
              drag?.over && text.states[drag.over]
            )
          : outcome}
      </p>
      {challenges.length === 0 ? (
        whenEmpty
      ) : (
        <>
          <StateTabs
            shown={shownState}
            target={target}
            challenges={challenges}
            onShow={show}
          />
          {/* Cards would cover a ring that the scrolled section draws itself. */}
          <div className="relative flex min-h-0 flex-1 after:pointer-events-none after:absolute after:inset-0 after:border-ring has-[>:focus-visible]:after:border-2 md:-mx-4">
            <section
              ref={columns}
              aria-label={text.board}
              tabIndex={scrollsSideways ? 0 : undefined}
              data-drag-scroll
              className={cn(
                "flex min-w-0 flex-1 outline-none md:scroll-px-4 md:overflow-x-auto md:px-4",
                // Snapping would undo the scrolling of a drag.
                !drag &&
                  "md:pointer-coarse:snap-x md:pointer-coarse:snap-mandatory"
              )}
            >
              {challengeStates.map((state) =>
                isCollapsed(state) ? (
                  <CollapsedColumn
                    key={state}
                    state={state}
                    challenges={challengesIn(state, challenges)}
                    isTarget={target === state}
                    onExpand={() => toggle(state)}
                  />
                ) : (
                  <BoardColumn
                    key={state}
                    state={state}
                    count={challengesIn(state, challenges).length}
                    isShown={shownState === state}
                    onCollapse={() => toggle(state)}
                  >
                    {cardsIn(state).map((challenge) =>
                      challenge.id === dragged?.id && target === state ? (
                        <DropPlaceholder
                          key="drop-placeholder"
                          challenge={challenge}
                        />
                      ) : (
                        <BoardCard
                          key={challenge.id}
                          challenge={challenge}
                          isLifted={challenge.id === dragged?.id}
                          handle={handle}
                        />
                      )
                    )}
                  </BoardColumn>
                )
              )}
            </section>
          </div>
        </>
      )}
      {dragged && drag?.origin && (
        <DraggedCard ref={draggedCard} challenge={dragged} from={drag.origin} />
      )}
      {board.loaded.state === "loaded" && (
        <OthersMoves
          key={competition.id}
          teamId={competition.team}
          cursor={board.loaded.value.cursor}
          challenges={all}
          heldId={drag?.challengeId}
        />
      )}
      <MoveDialogs
        moves={moves}
        elementToFocus={({ id }) => cardOrHeading(id)}
      />
    </>
  )
}
