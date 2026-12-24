import { getAgents, getCompetitions } from "@/api"

/** Includes the competitions that an agent can be limited to. */
export async function getTeamAgents(teamId: string) {
  const [agents, competitions] = await Promise.all([
    getAgents(teamId),
    getCompetitions(teamId),
  ])
  return { teamId, agents, competitions }
}
