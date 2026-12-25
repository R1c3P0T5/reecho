import { AgentItem } from "@/components/agent-item"
import { RefreshFailure } from "@/components/refresh-failure"
import { WhenLoaded } from "@/components/when-loaded"
import { agentsHeadingId } from "@/hooks/use-item-to-focus"
import { useLoaded } from "@/hooks/use-loaded"
import { useTeamEvents } from "@/hooks/use-team-events"
import { useText } from "@/i18n/language"
import { getTeamAgents, teamAgentEvents } from "@/team-agents"

/** Shows a captain the agents of every member. */
export function TeamAgents({ teamId }: { teamId: string }) {
  const text = useText()
  const { loaded, refreshFailure, reload, refresh, retry } = useLoaded(
    getTeamAgents,
    teamId
  )
  useTeamEvents(teamId, teamAgentEvents, refresh)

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
      </div>
      <p className="text-pretty text-muted-foreground">{text.teamAgentsHint}</p>
      {refreshFailure && (
        <RefreshFailure failure={refreshFailure} onRetry={refresh} />
      )}
      <WhenLoaded loaded={loaded} onRetry={retry}>
        {({ agents, competitions }) =>
          agents.length > 0 ? (
            <ul className="divide-y border-y">
              {agents.map((agent) => (
                <AgentItem
                  key={agent.id}
                  agent={agent}
                  owner={agent.owner.name}
                  competitions={competitions}
                  onRevoked={reload}
                />
              ))}
            </ul>
          ) : (
            <p className="text-pretty text-muted-foreground">
              {text.noTeamAgents}
            </p>
          )
        }
      </WhenLoaded>
    </section>
  )
}
