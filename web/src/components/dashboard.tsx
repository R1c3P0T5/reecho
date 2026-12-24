import { Link } from "react-router"

import type { BoardCompetition } from "@/api"
import { changesBoard } from "@/board-events"
import { phaseOf } from "@/competition-phase"
import { ClaimControls } from "@/components/claim-controls"
import { CompetitionSummary } from "@/components/competition-summary"
import { PageContent } from "@/components/page-content"
import { PageHeading } from "@/components/page-heading"
import { PointsByCategory } from "@/components/points-by-category"
import { RecentChanges } from "@/components/recent-changes"
import { RefreshFailure } from "@/components/refresh-failure"
import { UnclaimedChallenges } from "@/components/unclaimed-challenges"
import { WorkTimeline } from "@/components/work-timeline"
import type { BoardControl } from "@/hooks/use-board"
import { useNow } from "@/hooks/use-now"
import { useMatchingTeamEvents } from "@/hooks/use-team-events"
import { useText } from "@/i18n/language"

type Props = {
  competition: BoardCompetition
  board: BoardControl
}

export function Dashboard({ competition, board }: Props) {
  const text = useText()
  const { challenges, refresh, refreshFailure, hasSeen } = board
  const isOver = phaseOf(competition, useNow()) === "over"
  useMatchingTeamEvents(
    competition.team,
    (event) => changesBoard(event, competition.id),
    refresh,
    hasSeen
  )

  const changes = (
    <RecentChanges competitionId={competition.id} challenges={challenges} />
  )
  return (
    <PageContent>
      <div className="flex flex-col gap-2">
        <PageHeading>{text.dashboard.title}</PageHeading>
        {refreshFailure && (
          <RefreshFailure failure={refreshFailure} onRetry={refresh} />
        )}
        <CompetitionSummary competition={competition} challenges={challenges} />
      </div>
      {challenges.length === 0 ? (
        <p className="text-muted-foreground">
          {text.noChallenges}{" "}
          <Link
            to={`/competitions/${competition.id}`}
            className="rounded-sm text-foreground underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {text.dashboard.addOnBoard}
          </Link>
        </p>
      ) : (
        <ClaimControls
          challenges={challenges}
          onClaim={board.claim}
          onRenew={board.renew}
          onRelease={board.release}
          onReport={board.report}
        >
          {!isOver && (
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
              <UnclaimedChallenges challenges={challenges} />
              {changes}
            </div>
          )}
          <WorkTimeline competition={competition} challenges={challenges} />
          {isOver ? (
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
              <PointsByCategory challenges={challenges} />
              {changes}
            </div>
          ) : (
            <PointsByCategory challenges={challenges} />
          )}
        </ClaimControls>
      )}
    </PageContent>
  )
}
