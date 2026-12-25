import { useState } from "react"
import { Outlet, useMatch } from "react-router"

import type { User } from "@/api"
import { CompetitionNavigation } from "@/components/competition-navigation"
import { Frame } from "@/components/frame"
import { MainNavigation } from "@/components/main-navigation"
import { NewTeam } from "@/components/new-team"
import { SettingsNavigation } from "@/components/settings-navigation"
import { TeamNavigation } from "@/components/team-navigation"
import { useBoard } from "@/hooks/use-board"
import { useCompetitions } from "@/hooks/use-competitions-of-teams"
import { usePageAnswers } from "@/hooks/use-page-answers"
import { usePageScroll } from "@/hooks/use-page-scroll"
import { useShownTeam } from "@/hooks/use-shown-team"

type Props = {
  user: User
  onLeave: () => void
  onTeamsChanged: () => Promise<void>
}

/** Surrounds every page, so that the sidebar stays while the pages change. */
export function WorkspaceFrame({ user, onLeave, onTeamsChanged }: Props) {
  const { competitionId = "" } = usePageAnswers()
  const board = useBoard(competitionId)
  const competitions = useCompetitions()
  const isInSettings = useMatch("/settings/*") !== null
  const teamMatch = useMatch("/teams/:handle/*")
  const { team } = useShownTeam(user.teams, teamMatch?.params.handle ?? "")
  usePageScroll()
  const [creatingTeam, setCreatingTeam] = useState(false)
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
        ) : isInSettings ? (
          <SettingsNavigation isAdministrator={user.is_admin} />
        ) : team ? (
          <TeamNavigation team={team} />
        ) : (
          <MainNavigation
            teams={user.teams}
            competitions={competitions}
            onNewTeam={() => setCreatingTeam(true)}
          />
        )
      }
    >
      {/* Nothing of one competition may stay for the next. */}
      <Outlet key={competitionId} context={board} />
      {/* Outside the navigation, which the phone closes with its menu. */}
      <NewTeam
        open={creatingTeam}
        onOpenChange={setCreatingTeam}
        onCreated={onTeamsChanged}
      />
    </Frame>
  )
}
