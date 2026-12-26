import { useEffect } from "react"
import { Outlet, useLocation, useOutletContext } from "react-router"

import type { Board, RequestError, User } from "@/api"
import { changesBoard } from "@/board-events"
import { LastVisitTracker } from "@/components/last-visit-tracker"
import { MembersLoader } from "@/components/members-loader"
import { WhenPageLoaded } from "@/components/when-page-loaded"
import { holdCompetition } from "@/held-competition"
import { type BoardControl, loadBoard } from "@/hooks/use-board"
import { CompetitionContext } from "@/hooks/use-competition"
import { useCompetitionAddress } from "@/hooks/use-competition-address"
import { useCompetitionPageTitle } from "@/hooks/use-competition-page-title"
import { useLastLoaded } from "@/hooks/use-last-loaded"
import { usePageAnswers, usePageReload } from "@/hooks/use-page-answers"
import { useNotedStates } from "@/hooks/use-seen-states"
import { useStartPageWithoutTeam } from "@/hooks/use-start-page-without-team"
import { useMatchingTeamEvents } from "@/hooks/use-team-events"
import { useTeamPageOnDeletion } from "@/hooks/use-team-page-on-deletion"
import { type Viewer, ViewerContext } from "@/hooks/use-viewer"

/** Holds the pages of a competition, which share its board and members. */
export function CompetitionPages({ user }: { user: User }) {
  const board = useOutletContext<BoardControl>()
  const { failure } = usePageAnswers()
  // Someone who was removed can still be typing on the page.
  const shown = useLastLoaded(board.loaded)
  const teamId =
    shown.state === "loaded" ? shown.value.competition.team : undefined
  useTeamPageOnDeletion(
    board.loaded,
    user.teams.find(({ id }) => id === teamId)
  )
  useStartPageWithoutTeam(user.teams, teamId)
  const title = useCompetitionPageTitle()

  if (failure) return <UnknownCompetition failure={failure} />
  return (
    <WhenPageLoaded loaded={shown} onRetry={board.retry} heading={title}>
      {({ competition, cursor }) => (
        <ViewerContext value={viewerIn(competition.team, user)}>
          <MembersLoader teamId={competition.team}>
            <LastVisitTracker competitionId={competition.id} cursor={cursor}>
              <CompetitionPage competition={competition} board={board} />
            </LastVisitTracker>
          </MembersLoader>
        </ViewerContext>
      )}
    </WhenPageLoaded>
  )
}

/** Stands in for a page whose competition could not be told. */
function UnknownCompetition({ failure }: { failure: RequestError }) {
  const { reload, isReloading } = usePageReload()
  const title = useCompetitionPageTitle()
  return (
    <WhenPageLoaded
      heading={title}
      loaded={isReloading ? { state: "loading" } : { state: "failed", failure }}
      onRetry={reload}
    >
      {() => null}
    </WhenPageLoaded>
  )
}

type CompetitionPageProps = Pick<Board, "competition"> & { board: BoardControl }

function CompetitionPage({ competition, board }: CompetitionPageProps) {
  useMatchingTeamEvents(
    competition.team,
    (event) => changesBoard(event, competition.id),
    board.refresh,
    board.hasSeen
  )
  useNotedStates(
    board.loaded.state === "loaded" ? board.loaded.value.challenges : undefined
  )
  const { pathname } = useLocation()
  const page = usePageAnswers()
  const { refresh } = board
  // The event stream can stay silent without an error, such as after sleep.
  // biome-ignore lint/correctness/useExhaustiveDependencies: every page that opens asks again
  useEffect(() => {
    if (!page.find(loadBoard, competition.id)) refresh()
  }, [pathname, refresh])
  useEffect(() => holdCompetition(competition), [competition])
  // After the hold, so that the page under the new address does not request the board.
  useCompetitionAddress(competition)
  return (
    <CompetitionContext value={{ competition, board }}>
      <Outlet />
    </CompetitionContext>
  )
}

const viewerIn = (teamId: string, { id, teams }: User): Viewer => ({
  id,
  isCaptain: teams.some(
    (team) => team.id === teamId && team.role === "captain"
  ),
})
