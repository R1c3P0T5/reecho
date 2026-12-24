import { cn } from "cn"
import {
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react"

import { type Challenge, type ChallengeState, challengeStates } from "@/api"
import { challengesIn } from "@/board-order"
import { BoardCard } from "@/components/board-card"
import { BoardColumn } from "@/components/board-column"
import { CollapsedColumn } from "@/components/collapsed-column"
import { DraggedCard } from "@/components/dragged-card"
import { DropPlaceholder } from "@/components/drop-placeholder"
import { MoveFailure } from "@/components/move-failure"
import { StateNote } from "@/components/state-note"
import { StateTabs } from "@/components/state-tabs"
import type { BoardView } from "@/hooks/use-board-view"
import { useCardDrag } from "@/hooks/use-card-drag"
import {
  cardHandleId,
  cardOrHeading,
  useCardFocus,
} from "@/hooks/use-card-focus"
import { useCardLanding } from "@/hooks/use-card-landing"
import { useFrozenValue } from "@/hooks/use-frozen-value"
import { useMoves } from "@/hooks/use-moves"
import { useScrollsSideways } from "@/hooks/use-scrolls-sideways"
import { useStableCallback } from "@/hooks/use-stable-callback"
import { useText } from "@/i18n/language"
import { visibleText } from "@/visible-text"

type Props = {
  challenges: Challenge[]
  /** Those that the filter lets through. */
  matching: Challenge[]
  view: BoardView
  onMove: (
    challenge: Challenge,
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
  const { drag, draggedCard, handle } = useCardDrag(drop)
  // A card must not change its place under the pointer.
  const challenges = useFrozenValue(matching, drag !== undefined)
  const { shownState, show, follow, closedIsFolded, setClosedIsFolded } = view
  const [outcome, setOutcome] = useState("")
  const columns = useRef<HTMLElement>(null)
  const scrollsSideways = useScrollsSideways(columns)
  // The unfolded column needs more room than the collapsed one had.
  useLayoutEffect(() => {
    if (closedIsFolded) return
    columns.current
      ?.querySelector('[data-drop-state="closed"]')
      ?.scrollIntoView({ block: "nearest", inline: "nearest" })
  }, [closedIsFolded])
  // The focus scrolls the card into view first.
  const { focusCard } = useCardFocus()
  const { landCard } = useCardLanding()
  const {
    requestMove,
    question,
    answer,
    closeQuestion,
    failed,
    dismissFailure,
  } = useMoves(move)
  const moveFromMenu = useStableCallback(startMove)

  const find = (id?: string) => challenges.find((each) => each.id === id)
  const latest = ({ id }: Challenge) => all.find((each) => each.id === id)
  const dragged = find(drag?.challengeId)
  const target =
    dragged && drag?.over !== dragged.state ? drag?.over : undefined

  async function move(challenge: Challenge, to: ChallengeState, note?: string) {
    const { id } = challenge
    if (to === "closed") setClosedIsFolded(false)
    follow(id)
    focusCard(id)
    landCard(id)
    try {
      await onMove(challenge, to, note)
      show(to)
      setOutcome(text.cardMoved(visibleText(challenge.name), text.states[to]))
    } catch (error) {
      const focused = document.activeElement
      if (focused === document.body || focused?.id === cardHandleId(id)) {
        focusCard(id)
      }
      throw error
    }
  }

  function startMove(challenge: Challenge, to: ChallengeState) {
    setOutcome("")
    return requestMove(challenge, to)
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
    const moved = { ...dragged, state, state_since: new Date().toISOString() }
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

  // It keeps the state that the user saw, so that the server refuses a move that another member changed.
  const asked = question?.hasConflict
    ? (latest(question.challenge) ?? question.challenge)
    : question?.challenge
  return (
    <>
      <p id="card-keys" className="sr-only">
        {text.cardKeys}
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
                state === "closed" && closedIsFolded ? (
                  <CollapsedColumn
                    key={state}
                    state={state}
                    count={challengesIn(state, challenges).length}
                    isTarget={target === state}
                    onExpand={() => setClosedIsFolded(false)}
                  />
                ) : (
                  <BoardColumn
                    key={state}
                    state={state}
                    count={challengesIn(state, challenges).length}
                    isShown={shownState === state}
                    onCollapse={
                      state === "closed"
                        ? () => setClosedIsFolded(true)
                        : undefined
                    }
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
                          onMove={moveFromMenu}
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
      {question && asked && (
        <StateNote
          state={question.to}
          currentState={asked.state}
          challengeName={asked.name}
          open={question.open}
          onClose={closeQuestion}
          onSubmit={(note) => answer(asked, question.to, note)}
          elementToFocus={() => cardOrHeading(asked.id)}
        />
      )}
      {failed && (
        <MoveFailure
          challengeName={failed.challenge.name}
          currentState={latest(failed.challenge)?.state}
          failure={failed.failure}
          onDismiss={dismissFailure}
        />
      )}
    </>
  )
}
