import { useParams } from "react-router"

import { isGone, type User } from "@/api"
import { Board } from "@/components/board"
import { CompetitionNavigation } from "@/components/competition-navigation"
import { Frame } from "@/components/frame"
import { MembersLoader } from "@/components/members-loader"
import { PageContent } from "@/components/page-content"
import { PageNotFound } from "@/components/page-not-found"
import { WhenLoaded } from "@/components/when-loaded"
import { useBoard } from "@/hooks/use-board"
import { useCompetitions } from "@/hooks/use-competitions-of-teams"
import { type Viewer, ViewerContext } from "@/hooks/use-viewer"

type Props = { user: User; onLeave: () => void }

export function CompetitionPages({ user, onLeave }: Props) {
  const { competition: id = "" } = useParams()
  const board = useBoard(id)
  const { loaded, retry } = board
  const competition =
    loaded.state === "loaded" ? loaded.value.competition : undefined
  const competitions = useCompetitions()
  const isMissing = loaded.state === "failed" && isGone(loaded.failure)

  return (
    <Frame
      user={user}
      onLeave={onLeave}
      navigation={
        <CompetitionNavigation
          competition={competition}
          competitions={competitions}
          teams={user.teams}
        />
      }
    >
      {isMissing ? (
        <PageContent>
          <PageNotFound />
        </PageContent>
      ) : (
        <WhenLoaded
          loaded={loaded}
          onRetry={retry}
          className="not-has-[h1]:p-4"
        >
          {({ competition }) => (
            <ViewerContext value={viewerIn(competition.team, user)}>
              <MembersLoader teamId={competition.team}>
                <Board
                  key={competition.id}
                  teamId={competition.team}
                  board={board}
                />
              </MembersLoader>
            </ViewerContext>
          )}
        </WhenLoaded>
      )}
    </Frame>
  )
}

const viewerIn = (teamId: string, { id, teams }: User): Viewer => ({
  id,
  isCaptain: teams.some(
    (team) => team.id === teamId && team.role === "captain"
  ),
})
