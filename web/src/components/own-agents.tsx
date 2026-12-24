import type { User } from "@/api"
import { AgentItem } from "@/components/agent-item"
import { NewAgent } from "@/components/new-agent"
import { RefreshFailure } from "@/components/refresh-failure"
import { UntrustedText } from "@/components/untrusted-text"
import { WhenLoaded } from "@/components/when-loaded"
import { agentsHeadingId } from "@/hooks/use-item-to-focus"
import { useLoaded } from "@/hooks/use-loaded"
import { useEventsPerTeam } from "@/hooks/use-team-events"
import { useText } from "@/i18n/language"
import { getTeamAgents, teamAgentEvents } from "@/team-agents"

/** A string of the IDs stays the same while the teams do. */
const getAgentsOfTeams = (teamIds: string) =>
  Promise.all(teamIds.split(" ").map(getTeamAgents))

/** The user is in at least one team. */
export function OwnAgents({ user }: { user: User }) {
  const text = useText()
  const teamIds = user.teams.map(({ id }) => id)
  const { loaded, refreshFailure, reload, refresh, retry } = useLoaded(
    getAgentsOfTeams,
    teamIds.join(" ")
  )
  useEventsPerTeam(teamIds, teamAgentEvents, refresh)
  const teams = loaded.state === "loaded" ? loaded.value : []
  const teamsWithOwn = teams
    .map((team) => ({
      ...team,
      name: user.teams.find(({ id }) => id === team.teamId)?.name ?? "",
      // A captain gets the agents of every member.
      agents: team.agents.filter((agent) => agent.owner.id === user.id),
    }))
    .filter(({ agents }) => agents.length > 0)

  return (
    <section
      aria-labelledby={agentsHeadingId}
      className="flex max-w-list flex-col gap-2 xl:max-w-none"
    >
      <div className="section-header">
        <h2
          id={agentsHeadingId}
          tabIndex={-1}
          className="font-medium outline-none"
        >
          {text.agents}
        </h2>
        {/* Stays whatever the list does: its dialog holds input, then the only copy of a token. */}
        <NewAgent teams={user.teams} onCreated={refresh} />
      </div>
      {refreshFailure && (
        <RefreshFailure failure={refreshFailure} onRetry={refresh} />
      )}
      <WhenLoaded loaded={loaded} onRetry={retry}>
        {() =>
          teamsWithOwn.length > 0 ? (
            <div className="flex flex-col gap-4">
              {teamsWithOwn.map(({ teamId, name, agents, competitions }) => (
                <div key={teamId} className="flex flex-col gap-2">
                  {user.teams.length > 1 && (
                    <h3 className="wrap-anywhere text-muted-foreground">
                      <UntrustedText>{name}</UntrustedText>
                    </h3>
                  )}
                  <ul className="divide-y border-y">
                    {agents.map((agent) => (
                      <AgentItem
                        key={agent.id}
                        agent={agent}
                        competitions={competitions}
                        onRevoked={reload}
                      />
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-pretty text-muted-foreground">
              {text.noOwnAgents}
            </p>
          )
        }
      </WhenLoaded>
    </section>
  )
}
