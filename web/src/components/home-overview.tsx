import { getCompetitions, getTeamClaims, type Membership } from "@/api"
import { competitionProgressEvents } from "@/competition-events"
import { isRunning, phaseOf } from "@/competition-phase"
import { DeletedTeams } from "@/components/deleted-teams"
import { NextCompetition } from "@/components/next-competition"
import { OwnClaims } from "@/components/own-claims"
import { RunningCompetitions } from "@/components/running-competitions"
import { TeamLoad } from "@/components/team-load"
import { TeamPageLinks } from "@/components/team-page-links"
import { WriteupsDue } from "@/components/writeups-due"
import { byEnd, teamToTell } from "@/home-competitions"
import { useLoadedPerTeam } from "@/hooks/use-loaded-per-team"
import { useNow } from "@/hooks/use-now"
import { useText } from "@/i18n/language"
import { teamClaimEvents, unexpired } from "@/team-claims"

type Props = {
  teams: Membership[]
  userId: string
  onTeamsChanged: () => Promise<void>
}

/** What needs the user now, over their teams. */
export function HomeOverview({ teams, userId, onTeamsChanged }: Props) {
  const text = useText()
  const now = useNow()
  const teamIds = teams.map(({ id }) => id)
  const competitions = useLoadedPerTeam(
    getCompetitions,
    teamIds,
    competitionProgressEvents
  )
  const claims = useLoadedPerTeam(getTeamClaims, teamIds, teamClaimEvents)
  const claimsOf = (teamId: string) => {
    const loaded = claims.loadedOf(teamId)
    return loaded.state === "loaded" ? unexpired(loaded.value, now) : undefined
  }

  const all = teams.flatMap(({ id }) => {
    const loaded = competitions.loadedOf(id)
    return loaded.state === "loaded" ? loaded.value : []
  })
  const active = teams.flatMap(({ id }) => claimsOf(id) ?? [])
  const running = all
    .filter((competition) => isRunning(competition, active, now))
    .sort(byEnd)
  const [next] = all
    .filter((competition) => phaseOf(competition, now) === "upcoming")
    .sort(
      (a, b) => Date.parse(a.starts_at ?? "") - Date.parse(b.starts_at ?? "")
    )
  const own = active
    .filter(({ actor }) => actor.user.id === userId)
    .sort((a, b) => Date.parse(a.expires_at) - Date.parse(b.expires_at))
  const competitionFailures = teams.filter(
    ({ id }) => competitions.loadedOf(id).state !== "loaded"
  )
  const claimFailures = teams.filter(
    ({ id }) => claims.loadedOf(id).state === "failed"
  )

  const hasRunning = running.length > 0
  const nextBlock = next && (
    <NextCompetition
      key="next"
      competition={next}
      teamName={
        teams.length > 1
          ? teams.find(({ id }) => id === next.team)?.name
          : undefined
      }
    />
  )
  const writeupsBlock = (
    <WriteupsDue
      key="writeups"
      teamOf={({ competition }) => teamToTell(competition, all, teams)}
    />
  )
  const ownBlock = (
    <OwnClaims
      key="own"
      claims={own}
      competitionOf={(claim) => {
        const competition = all.find(({ id }) => id === claim.competition)
        return competition
          ? {
              name: competition.name,
              team: teamToTell(competition, all, teams),
            }
          : { name: "" }
      }}
      failures={claimFailures.map((team) => (
        <TeamLoad
          key={team.id}
          team={team}
          loaded={claims.loadedOf(team.id)}
          onRetry={() => claims.retry(team.id)}
        />
      ))}
    />
  )

  return (
    <>
      <div className={hasRunning ? "page-split" : "page-main"}>
        <div className="flex min-w-0 flex-col gap-4">
          {competitionFailures.map((team) => (
            <TeamLoad
              key={team.id}
              team={team}
              loaded={competitions.loadedOf(team.id)}
              onRetry={() => competitions.retry(team.id)}
            />
          ))}
          {hasRunning && (
            <RunningCompetitions
              competitions={running}
              teams={teams}
              claimsOf={claimsOf}
            />
          )}
          {!hasRunning && competitionFailures.length === 0 && (
            <p className="text-muted-foreground">{text.noneRunning}</p>
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-8 empty:hidden">
          {hasRunning
            ? [ownBlock, writeupsBlock, nextBlock]
            : [nextBlock, writeupsBlock, ownBlock]}
        </div>
      </div>
      <div className="page-main empty:hidden">
        {!hasRunning && <TeamPageLinks teams={teams} />}
        <DeletedTeams teams={teams} onRestored={onTeamsChanged} />
      </div>
    </>
  )
}
