import { getTeamClaims } from "@/api"
import { useLoaded } from "@/hooks/use-loaded"
import { useTeamEvents } from "@/hooks/use-team-events"
import { teamClaimEvents } from "@/team-claims"

export function useTeamClaims(teamId: string) {
  const { loaded, refresh, retry } = useLoaded(getTeamClaims, teamId)
  useTeamEvents(teamId, teamClaimEvents, refresh)
  return { loaded, retry }
}
