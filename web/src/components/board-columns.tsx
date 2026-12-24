import { type Challenge, challengeStates } from "@/api"
import { challengesIn } from "@/board-order"
import { BoardCard } from "@/components/board-card"
import { BoardColumn } from "@/components/board-column"
import { CollapsedColumn } from "@/components/collapsed-column"
import { StateTabs } from "@/components/state-tabs"
import { useBoardView } from "@/hooks/use-board-view"

export function BoardColumns({ challenges }: { challenges: Challenge[] }) {
  const { shownState, show, closedIsFolded, setClosedIsFolded } =
    useBoardView(challenges)

  return (
    <>
      <StateTabs shown={shownState} challenges={challenges} onShow={show} />
      <div className="flex min-h-0 flex-1 md:overflow-x-auto">
        {challengeStates.map((state) => {
          const cards = challengesIn(state, challenges)
          return state === "closed" && closedIsFolded ? (
            <CollapsedColumn
              key={state}
              state={state}
              count={cards.length}
              onExpand={() => setClosedIsFolded(false)}
            />
          ) : (
            <BoardColumn
              key={state}
              state={state}
              count={cards.length}
              isShown={shownState === state}
              onCollapse={
                state === "closed" ? () => setClosedIsFolded(true) : undefined
              }
            >
              {cards.map((challenge) => (
                <BoardCard key={challenge.id} challenge={challenge} />
              ))}
            </BoardColumn>
          )
        })}
      </div>
    </>
  )
}
