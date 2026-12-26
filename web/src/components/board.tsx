import type { ChallengeDetails } from "@/api"
import {
  type BoardFilter,
  filterChallenges,
  isFiltering,
  noFilter,
} from "@/board-filter"
import { BoardColumns } from "@/components/board-columns"
import { BoardFilters } from "@/components/board-filters"
import { EmptyBoardCTFdLink } from "@/components/empty-board-ctfd-link"
import { NewChallenge } from "@/components/new-challenge"
import { PageHeading } from "@/components/page-heading"
import { RefreshFailure } from "@/components/refresh-failure"
import { useBoardFilter } from "@/hooks/use-board-filter"
import { useBoardView } from "@/hooks/use-board-view"
import { useCompetition } from "@/hooks/use-competition"
import { useNow } from "@/hooks/use-now"
import { useViewer } from "@/hooks/use-viewer"
import { useText } from "@/i18n/language"

export function Board() {
  const text = useText()
  const { isCaptain } = useViewer()
  const { board } = useCompetition()
  const { challenges, refresh, refreshFailure, create, move } = board
  const { filter, changeFilter } = useBoardFilter()
  const now = useNow()
  const matching = filterChallenges(challenges, filter, now)
  const view = useBoardView(matching)

  // Only a change of the filter turns the column of a phone, not a live change.
  function filterBoard(change: Partial<BoardFilter>) {
    changeFilter(change)
    view.reveal(filterChallenges(challenges, { ...filter, ...change }, now))
  }

  async function createAndShow(details: ChallengeDetails) {
    const created = await create(details)
    if (filterChallenges([created], filter, now).length === 0) {
      changeFilter(noFilter)
    }
    view.show(created.state)
    return created
  }

  return (
    <div className="flex h-[calc(100dvh-3rem)] flex-col gap-2 px-4 pt-4 md:h-dvh">
      <div className="flex min-h-8 flex-wrap items-start gap-x-4 gap-y-2">
        <PageHeading>{text.board}</PageHeading>
        {(challenges.length > 0 || isFiltering(filter)) && (
          <BoardFilters
            challenges={challenges}
            filter={filter}
            onChange={filterBoard}
          />
        )}
        <div className="ml-auto">
          <NewChallenge challenges={challenges} onCreate={createAndShow} />
        </div>
      </div>
      {refreshFailure && (
        <RefreshFailure failure={refreshFailure} onRetry={refresh} />
      )}
      <div className="flex min-h-0 flex-1 flex-col max-md:gap-2">
        <BoardColumns
          challenges={challenges}
          matching={matching}
          isFiltered={isFiltering(filter)}
          view={view}
          onMove={move}
          whenEmpty={
            <div className="flex flex-col items-start gap-4">
              <p role="status" className="text-muted-foreground">
                {challenges.length > 0
                  ? text.noMatchingChallenges
                  : text.noChallenges}
              </p>
              {challenges.length === 0 && isCaptain && <EmptyBoardCTFdLink />}
            </div>
          }
        />
      </div>
    </div>
  )
}
