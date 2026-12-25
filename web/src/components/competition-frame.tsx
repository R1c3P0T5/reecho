import type { ReactNode } from "react"

import { type Board, isGone, type User } from "@/api"
import { CompetitionNavigation } from "@/components/competition-navigation"
import { Frame } from "@/components/frame"
import { LastVisitTracker } from "@/components/last-visit-tracker"
import { MembersLoader } from "@/components/members-loader"
import { PageContent } from "@/components/page-content"
import { PageNotFound } from "@/components/page-not-found"
import { WhenLoaded } from "@/components/when-loaded"
import { useCompetitions } from "@/hooks/use-competitions-of-teams"
import type { Loaded } from "@/hooks/use-loaded"
import { type Viewer, ViewerContext } from "@/hooks/use-viewer"

type Props<Content> = {
  user: User
  onLeave: () => void
  loaded: Loaded<Content>
  onRetry: () => void
  children: (content: Content) => ReactNode
}

/** Surrounds a page of a competition. */
export function CompetitionFrame<
  Content extends Pick<Board, "competition" | "challenges" | "cursor">,
>({ user, onLeave, loaded, onRetry, children }: Props<Content>) {
  const competitions = useCompetitions()
  const isMissing = loaded.state === "failed" && isGone(loaded.failure)

  return (
    <Frame
      user={user}
      onLeave={onLeave}
      navigation={
        <CompetitionNavigation
          board={loaded.state === "loaded" ? loaded.value : undefined}
          userId={user.id}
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
          onRetry={onRetry}
          className="not-has-[h1]:p-4"
        >
          {(content) => (
            <ViewerContext value={viewerIn(content.competition.team, user)}>
              <MembersLoader
                // The names of one team never stand in for another.
                key={content.competition.team}
                teamId={content.competition.team}
              >
                <LastVisitTracker
                  key={content.competition.id}
                  competitionId={content.competition.id}
                  cursor={content.cursor}
                >
                  {children(content)}
                </LastVisitTracker>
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
