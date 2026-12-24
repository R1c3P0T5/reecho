import type { BoardCompetition } from "@/api"
import { changesBoard } from "@/board-events"
import { CTFdAccount } from "@/components/ctfd-account"
import { CTFdSync } from "@/components/ctfd-sync"
import { NameConflicts } from "@/components/name-conflicts"
import { NoCTFd } from "@/components/no-ctfd"
import { PageContent } from "@/components/page-content"
import { PageHeading } from "@/components/page-heading"
import { RefreshFailure } from "@/components/refresh-failure"
import { ServerKeyMissing } from "@/components/server-key-missing"
import { WhenLoaded } from "@/components/when-loaded"
import type { BoardControl } from "@/hooks/use-board"
import { useCTFdOverview } from "@/hooks/use-ctfd-overview"
import { ctfdStateId } from "@/hooks/use-item-to-focus"
import { useMatchingTeamEvents } from "@/hooks/use-team-events"
import { useViewer } from "@/hooks/use-viewer"
import { useText } from "@/i18n/language"

type Props = { competition: BoardCompetition; board: BoardControl }

/** Shows how the challenges of a competition come from its CTFd. */
export function CTFdConnectionContent({ competition, board }: Props) {
  const text = useText()
  const { isCaptain } = useViewer()
  const { loaded, refreshFailure, refresh, retry } = useCTFdOverview(
    competition.id,
    competition.team
  )
  useMatchingTeamEvents(
    competition.team,
    (event) => changesBoard(event, competition.id),
    board.refresh,
    board.hasSeen
  )
  const failure = refreshFailure ?? board.refreshFailure

  const refreshAll = async () => {
    await Promise.all([refresh(), board.refresh()])
  }

  return (
    <PageContent>
      <PageHeading>{text.ctfd.title}</PageHeading>
      {failure && <RefreshFailure failure={failure} onRetry={refreshAll} />}
      <div id={ctfdStateId} tabIndex={-1} className="outline-none">
        <WhenLoaded loaded={loaded} onRetry={retry}>
          {({ source, server_key_missing, name_conflicts }) =>
            source ? (
              <div className="page-split">
                <div className="flex min-w-0 flex-col gap-8">
                  {server_key_missing ? (
                    <ServerKeyMissing lastSuccessAt={source.last_success_at} />
                  ) : (
                    <CTFdSync
                      source={source}
                      competition={competition}
                      onSynced={refreshAll}
                    />
                  )}
                  <NameConflicts
                    conflicts={name_conflicts}
                    challenges={board.challenges}
                    onLinked={refreshAll}
                  />
                </div>
                <CTFdAccount
                  source={source}
                  competitionId={competition.id}
                  isCaptain={isCaptain}
                  canChange={!server_key_missing}
                  onRemoved={refreshAll}
                />
              </div>
            ) : server_key_missing ? (
              <ServerKeyMissing />
            ) : (
              <NoCTFd competitionId={competition.id} isCaptain={isCaptain} />
            )
          }
        </WhenLoaded>
      </div>
    </PageContent>
  )
}
