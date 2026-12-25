import { Link } from "react-router"

import { competitionPath } from "@/competition-path"
import { phaseOf } from "@/competition-phase"
import { ChallengesToReview } from "@/components/challenges-to-review"
import { ClaimControls } from "@/components/claim-controls"
import { CompetitionSummary } from "@/components/competition-summary"
import { PageContent } from "@/components/page-content"
import { PageHeading } from "@/components/page-heading"
import { PointsByCategory } from "@/components/points-by-category"
import { RecentChanges } from "@/components/recent-changes"
import { RefreshFailure } from "@/components/refresh-failure"
import { UnclaimedChallenges } from "@/components/unclaimed-challenges"
import { WorkTimeline } from "@/components/work-timeline"
import { useCompetition } from "@/hooks/use-competition"
import { useNow } from "@/hooks/use-now"
import { useText } from "@/i18n/language"

export function Dashboard() {
  const text = useText()
  const { competition, board } = useCompetition()
  const { challenges, refresh, refreshFailure } = board
  const isOver = phaseOf(competition, useNow()) === "over"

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
            to={competitionPath(competition)}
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
              <ChallengesToReview challenges={challenges} />
              <UnclaimedChallenges challenges={challenges} />
            </div>
          )}
          <WorkTimeline competition={competition} challenges={challenges} />
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
            <PointsByCategory challenges={challenges} />
            <RecentChanges
              competitionId={competition.id}
              challenges={challenges}
            />
          </div>
        </ClaimControls>
      )}
    </PageContent>
  )
}
