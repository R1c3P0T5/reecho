import { getAgents, getCompetitions } from "@/api"

/** The events that change what getTeamAgents gives. */
export const teamAgentEvents = [
  "agent_added",
  "agent_revoked",
  "competition_changed",
] as const

/** Includes the competitions that an agent can be limited to. */
export async function getTeamAgents(teamId: string) {
  const [agents, competitions] = await Promise.all([
    getAgents(teamId),
    getCompetitions(teamId),
  ])
  return { teamId, agents, competitions }
}
