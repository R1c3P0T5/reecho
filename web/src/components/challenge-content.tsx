import type { FullChallenge } from "@/api"
import { boardEvents } from "@/board-events"
import { Activity } from "@/components/activity"
import { ChallengeDeleted } from "@/components/challenge-deleted"
import { ChallengeHeader } from "@/components/challenge-header"
import { Connection } from "@/components/connection"
import { Markdown } from "@/components/markdown"
import { PageContent } from "@/components/page-content"
import { RefreshFailure } from "@/components/refresh-failure"
import type { ChallengeControl } from "@/hooks/use-challenge"
import { useTeamEvents } from "@/hooks/use-team-events"
import { useText } from "@/i18n/language"

type Props = {
  teamId: string
  challenge: FullChallenge
  control: ChallengeControl
}

export function ChallengeContent({ teamId, challenge, control }: Props) {
  const text = useText()
  const { isDeleted, refresh, refreshFailure, hasSeen } = control
  useTeamEvents(teamId, boardEvents, refresh, hasSeen)
  return (
    <PageContent>
      {isDeleted && <ChallengeDeleted />}
      {refreshFailure && (
        <RefreshFailure failure={refreshFailure} onRetry={refresh} />
      )}
      <div className="page-split border-b pb-8">
        <div className="flex min-w-0 flex-col gap-6">
          <ChallengeHeader challenge={challenge} control={control} />
          <section aria-label={text.description}>
            {challenge.description ? (
              <Markdown headingsBelow={1}>{challenge.description}</Markdown>
            ) : (
              <p className="text-muted-foreground">{text.noDescription}</p>
            )}
          </section>
        </div>
        {challenge.connection && (
          <Connection connection={challenge.connection} />
        )}
      </div>
      <Activity challenge={challenge} />
    </PageContent>
  )
}
