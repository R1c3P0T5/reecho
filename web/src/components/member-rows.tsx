import { type ReactNode, useState } from "react"

import { AgentLabel } from "@/components/agent-label"
import { AgentsToggle } from "@/components/agents-toggle"
import { BranchStart } from "@/components/branch-start"
import { ClaimRow } from "@/components/claim-row"
import { MemberLabel } from "@/components/member-label"
import { useText } from "@/i18n/language"
import type { TimedClaim } from "@/timed-claim"
import { visibleText } from "@/visible-text"

/** The rows of more agents are collapsed at first. */
const maxExpandedAgents = 5

type ActorWork = {
  name: string
  /** The oldest first. */
  claims: TimedClaim[]
  /** Stands behind the present, where no work of the actor runs. */
  note?: ReactNode
}
export type AgentWork = ActorWork & { id: string }

type Props = ActorWork & {
  agents?: AgentWork[]
  /** Also those that have no row here. */
  agentCount?: number
}

/** The work of a member, and of each of their agents below. */
export function MemberRows({
  name,
  claims,
  note,
  agents = [],
  agentCount = agents.length,
}: Props) {
  const text = useText()
  const [expandedByUser, setExpandedByUser] = useState<boolean>()
  const isExpanded = expandedByUser ?? agents.length <= maxExpandedAgents
  const running = agents.flatMap((agent) =>
    agent.claims
      .filter(({ isRunning }) => isRunning)
      .map((claim) => ({ ...claim, agentName: agent.name }))
  )
  return (
    <li>
      <ClaimRow
        label={
          <div className="flex gap-2">
            <MemberLabel name={name} />
            {agents.length > 0 && (
              <AgentsToggle
                ownerName={name}
                count={agentCount}
                isExpanded={isExpanded}
                onToggle={() => setExpandedByUser(!isExpanded)}
              />
            )}
            {agents.length > 0 && isExpanded && <BranchStart />}
          </div>
        }
        actorName={name}
        claims={claims}
        agentClaims={isExpanded ? [] : running}
        note={note}
      />
      {agents.length > 0 && isExpanded && (
        <ul
          data-nested
          className="col-span-full grid grid-cols-subgrid *:col-span-full *:grid *:grid-cols-subgrid"
        >
          {agents.map((agent) => (
            <li key={agent.id} className="group/agent">
              <ClaimRow
                label={
                  <div className="pl-5">
                    <AgentLabel name={agent.name} />
                  </div>
                }
                actorName={text.agentOf(
                  visibleText(agent.name),
                  visibleText(name)
                )}
                claims={agent.claims}
                note={agent.note}
              />
            </li>
          ))}
        </ul>
      )}
    </li>
  )
}
