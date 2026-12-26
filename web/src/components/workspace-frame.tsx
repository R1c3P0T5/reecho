import { Fragment, useState } from "react"
import { Outlet, useLocation, useMatch } from "react-router"

import type { User } from "@/api"
import { CompetitionNavigation } from "@/components/competition-navigation"
import { Frame } from "@/components/frame"
import { JumpToChallenge } from "@/components/jump-to-challenge"
import { MainNavigation } from "@/components/main-navigation"
import { NewTeam } from "@/components/new-team"
import { SettingsNavigation } from "@/components/settings-navigation"
import { TeamNavigation } from "@/components/team-navigation"
import { useBoard } from "@/hooks/use-board"
import { useCompetitions } from "@/hooks/use-competitions-of-teams"
import { usePageAnswers } from "@/hooks/use-page-answers"
import { usePageScroll } from "@/hooks/use-page-scroll"
import { useShownTeam } from "@/hooks/use-shown-team"
import { pageKeyOf } from "@/page-key"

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
  const competitionTeam =
    board.loaded.state === "loaded"
      ? board.loaded.value.competition.team
      : undefined
  const teamHere = competitionId
    ? user.teams.find(({ id }) => id === competitionTeam)
    : team
  usePageScroll()
  const [creatingTeam, setCreatingTeam] = useState(false)
  const pageKey = pageKeyOf(useLocation())
  const [jumpingOn, setJumpingOn] = useState<string>()
  // Going to another page ends it, such as by Back.
  if (jumpingOn !== undefined && jumpingOn !== pageKey) setJumpingOn(undefined)
  const isJumping = jumpingOn !== undefined
  const setJumping = (open: boolean) => setJumpingOn(open ? pageKey : undefined)
  return (
    <Frame
      user={user}
      myTeam={user.teams.length === 1 ? user.teams[0] : teamHere}
      onLeave={onLeave}
      isJumping={isJumping}
      navigation={
        competitionId ? (
          <CompetitionNavigation
            board={
              board.loaded.state === "loaded" ? board.loaded.value : undefined
            }
            userId={user.id}
            onJump={() => setJumping(true)}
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
      <Fragment key={competitionId}>
        <Outlet context={board} />
        {/* Outside the navigation, which the phone closes with its menu. */}
        {competitionId && board.loaded.state === "loaded" && (
          <JumpToChallenge
            open={isJumping}
            onOpenChange={setJumping}
            challenges={board.challenges}
            userId={user.id}
          />
        )}
      </Fragment>
      <NewTeam
        open={creatingTeam}
        onOpenChange={setCreatingTeam}
        onCreated={onTeamsChanged}
      />
    </Frame>
  )
}
