import type { Challenge, ChallengeDetails, ClaimDetails } from "@/api"
import { filterChallenges, isFiltering, noFilter } from "@/board-filter"
import { BoardColumns } from "@/components/board-columns"
import { BoardFilters } from "@/components/board-filters"
import { ClaimControls } from "@/components/claim-controls"
import { NewChallenge } from "@/components/new-challenge"
import { PageHeading } from "@/components/page-heading"
import { RefreshFailure } from "@/components/refresh-failure"
import type { BoardControl } from "@/hooks/use-board"
import { useBoardFilter } from "@/hooks/use-board-filter"
import { useBoardView } from "@/hooks/use-board-view"
import { useNow } from "@/hooks/use-now"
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
  "claimed",
  "claim_renewed",
  "claim_released",
  "claim_expired",
  "agent_revoked",
  // These restart the claim of their author.
  "finding_added",
  "finding_edited",
  "finding_judged",
  "verdict_undone",
  "commented",
] as const

type Props = { teamId: string; board: BoardControl }

export function Board({ teamId, board }: Props) {
  const text = useText()
  const { challenges, refresh, refreshFailure, hasSeen, create, move } = board
  useTeamEvents(teamId, boardEvents, refresh, hasSeen)
  const { filter, changeFilter } = useBoardFilter()
  const now = useNow()
  const matching = filterChallenges(challenges, filter, now)
  const view = useBoardView(matching)

  async function createAndShow(details: ChallengeDetails) {
    const created = await create(details)
    if (filterChallenges([created], filter, now).length === 0) {
      changeFilter(noFilter)
    }
    view.show(created.state)
    return created
  }

  async function claimAndShow(challenge: Challenge, work: ClaimDetails) {
    await board.claim(challenge, work)
    if (challenge.state === "open") view.show("doing")
  }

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
        <div className="ml-auto">
          <NewChallenge challenges={challenges} onCreate={createAndShow} />
        </div>
      </div>
      {refreshFailure && (
        <RefreshFailure failure={refreshFailure} onRetry={refresh} />
      )}
      <div className="flex min-h-0 flex-1 flex-col max-md:gap-2">
        <ClaimControls
          challenges={challenges}
          onClaim={claimAndShow}
          onRenew={board.renew}
          onRelease={board.release}
        >
          <BoardColumns
            challenges={challenges}
            matching={matching}
            view={view}
            onMove={move}
            whenEmpty={
              <p role="status" className="text-muted-foreground">
                {challenges.length > 0
                  ? text.noMatchingChallenges
                  : text.noChallenges}
              </p>
            }
          />
        </ClaimControls>
      </div>
    </div>
  )
}
