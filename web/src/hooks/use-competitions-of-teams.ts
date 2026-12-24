import { createContext, useCallback, useContext, useState } from "react"

import { type Competition, getCompetitions, type Membership } from "@/api"
import { useEventsPerTeam } from "@/hooks/use-team-events"

const competitionEvents = ["competition_changed"] as const

/** A team is missing until its competitions are loaded, and keeps the old ones when a request fails. */
export function useCompetitionsOfTeams(teams: Membership[]) {
  const [competitions, setCompetitions] = useState<
    Record<string, Competition[]>
  >({})
  const load = useCallback(async (teamId: string) => {
    const loaded = await getCompetitions(teamId)
    setCompetitions((all) => ({ ...all, [teamId]: loaded }))
  }, [])
  // The first event of each team loads them, so that no change is lost in between.
  useEventsPerTeam(
    teams.map(({ id }) => id),
    competitionEvents,
    load
  )
  return teams.flatMap(({ id }) => competitions[id] ?? [])
}

/** The competitions of all teams of the user. */
export const CompetitionsContext = createContext<Competition[]>([])

export const useCompetitions = () => useContext(CompetitionsContext)
