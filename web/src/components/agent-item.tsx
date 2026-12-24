import type { Agent, Competition } from "@/api"
import { DateTime } from "@/components/date-time"
import { RevokeAgent } from "@/components/revoke-agent"
import { UntrustedText } from "@/components/untrusted-text"
import { itemId } from "@/hooks/use-item-to-focus"
import { useNow } from "@/hooks/use-now"
import { useText } from "@/i18n/language"

type Props = {
  agent: Agent
  /** Unset where it is clear whose agent it is. */
  owner?: string
  competitions: Competition[]
  onRevoked: () => Promise<void>
}

export function AgentItem({ agent, owner, competitions, onRevoked }: Props) {
  const text = useText()
  const now = useNow()
  const isExpired =
    agent.expires_at !== null && Date.parse(agent.expires_at) <= now
  const competition = competitions.find(({ id }) => id === agent.competition)
  return (
    <li
      id={itemId("agent", agent.id)}
      className="flex items-center justify-between gap-4 py-2"
    >
      <div className="wrap-anywhere">
        <p>
          <UntrustedText>{agent.name}</UntrustedText>
        </p>
        <div className="flex flex-wrap gap-x-4 text-muted-foreground">
          {owner && (
            <p>
              <UntrustedText>{text.agentOwner(owner)}</UntrustedText>
            </p>
          )}
          <p>{agent.read_only ? text.readOnly : text.readAndWrite}</p>
          <p>
            {agent.competition ? (
              <UntrustedText>
                {competition?.name ?? text.deletedCompetition}
              </UntrustedText>
            ) : (
              text.everyCompetition
            )}
          </p>
          <p>
            {agent.expires_at ? (
              <>
                {isExpired ? text.expired : text.expires}{" "}
                <DateTime>{agent.expires_at}</DateTime>
              </>
            ) : (
              text.neverExpires
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-x-4 text-muted-foreground">
          <p>
            {agent.last_used_at ? (
              <>
                {text.lastUsed} <DateTime>{agent.last_used_at}</DateTime>
              </>
            ) : (
              text.neverUsed
            )}
          </p>
          <p>
            {text.created} <DateTime>{agent.created_at}</DateTime>
          </p>
        </div>
      </div>
      <RevokeAgent agent={agent} onRevoked={onRevoked} />
    </li>
  )
}
