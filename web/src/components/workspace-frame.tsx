import { Outlet } from "react-router"

import type { User } from "@/api"
import { CompetitionNavigation } from "@/components/competition-navigation"
import { Frame } from "@/components/frame"
import { MainNavigation } from "@/components/main-navigation"
import { useBoard } from "@/hooks/use-board"
import { useCompetitions } from "@/hooks/use-competitions-of-teams"
import { usePageAnswers } from "@/hooks/use-page-answers"
import { usePageScroll } from "@/hooks/use-page-scroll"

type Props = { user: User; onLeave: () => void }

/** Surrounds every page, so that the sidebar stays while the pages change. */
export function WorkspaceFrame({ user, onLeave }: Props) {
  const { competitionId = "" } = usePageAnswers()
  const board = useBoard(competitionId)
  const competitions = useCompetitions()
  usePageScroll()
  return (
    <Frame
      user={user}
      onLeave={onLeave}
      navigation={
        competitionId ? (
          <CompetitionNavigation
            board={
              board.loaded.state === "loaded" ? board.loaded.value : undefined
            }
            userId={user.id}
          />
        ) : (
          <MainNavigation
            teams={user.teams}
            isAdministrator={user.is_admin}
            competitions={competitions}
          />
        )
      }
    >
      {/* Nothing of one competition may stay for the next. */}
      <Outlet key={competitionId} context={board} />
    </Frame>
  )
}
