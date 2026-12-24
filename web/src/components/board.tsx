import { filterChallenges, isFiltering } from "@/board-filter"
import { BoardColumns } from "@/components/board-columns"
import { BoardFilters } from "@/components/board-filters"
import { PageHeading } from "@/components/page-heading"
import { RefreshFailure } from "@/components/refresh-failure"
import type { BoardControl } from "@/hooks/use-board"
import { useBoardFilter } from "@/hooks/use-board-filter"
import { useTeamEvents } from "@/hooks/use-team-events"
import { useText } from "@/i18n/language"

const boardEvents = [
  "competition_changed",
  "challenge_added",
  "challenge_updated",
  "challenge_moved",
  "challenge_deleted",
  "assigned",
  "unassigned",
  "member_changed",
] as const

type Props = { teamId: string; board: BoardControl }

export function Board({ teamId, board }: Props) {
  const text = useText()
  const { challenges, refresh, refreshFailure, hasSeen, move } = board
  useTeamEvents(teamId, boardEvents, refresh, hasSeen)
  const { filter, changeFilter } = useBoardFilter()

  return (
    <div className="flex h-[calc(100dvh-3rem)] flex-col gap-2 px-4 pt-4 md:h-dvh">
      <div className="flex min-h-8 flex-wrap items-center gap-x-4 gap-y-2">
        <PageHeading>{text.board}</PageHeading>
        {(challenges.length > 0 || isFiltering(filter)) && (
          <BoardFilters
            challenges={challenges}
            filter={filter}
            onChange={changeFilter}
          />
        )}
      </div>
      {refreshFailure && (
        <RefreshFailure failure={refreshFailure} onRetry={refresh} />
      )}
      <div className="flex min-h-0 flex-1 flex-col max-md:gap-2">
        <BoardColumns
          challenges={challenges}
          matching={filterChallenges(challenges, filter)}
          onMove={move}
          whenEmpty={
            <p role="status" className="text-muted-foreground">
              {challenges.length > 0
                ? text.noMatchingChallenges
                : text.noChallenges}
            </p>
          }
        />
      </div>
    </div>
  )
}
