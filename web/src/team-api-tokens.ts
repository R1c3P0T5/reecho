import { getApiTokens, getCompetitions } from "@/api"

/** The events that change what getTeamApiTokens gives. */
export const teamApiTokenEvents = [
  "token_added",
  "token_revoked",
  "competition_changed",
] as const

/** A string of the IDs stays the same while the teams do. */
export const getApiTokensOfTeams = (teamIds: string) =>
  Promise.all(teamIds.split(" ").map(getTeamApiTokens))

/** Includes the competitions that an token can be limited to. */
export async function getTeamApiTokens(teamId: string) {
  const [apiTokens, competitions] = await Promise.all([
    getApiTokens(teamId),
    getCompetitions(teamId),
  ])
  return { teamId, apiTokens, competitions }
}
