import { getTeam, type Membership } from "@/api"
import { useEventsPerTeam } from "@/hooks/use-team-events"
import { memberEvents } from "@/member-events"

// The answer keeps the pictures of the members.
const load = async (teamId: string) => {
  await getTeam(teamId)
}

/** Loads the pictures of teammates, whose avatars also stand on pages that load no team. */
export function useTeamPictures(teams: Membership[]) {
  useEventsPerTeam(
    teams.map(({ id }) => id),
    memberEvents,
    load
  )
}
