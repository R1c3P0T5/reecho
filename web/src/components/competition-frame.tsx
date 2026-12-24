import type { ReactNode } from "react"

import { type BoardCompetition, isGone, type User } from "@/api"
import { CompetitionNavigation } from "@/components/competition-navigation"
import { Frame } from "@/components/frame"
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
  Content extends { competition: BoardCompetition },
>({ user, onLeave, loaded, onRetry, children }: Props<Content>) {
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
          onRetry={onRetry}
          className="not-has-[h1]:p-4"
        >
          {(content) => (
            <ViewerContext value={viewerIn(content.competition.team, user)}>
              <MembersLoader teamId={content.competition.team}>
                {children(content)}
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
