import { type ReactNode, useState } from "react"
import { BranchStart } from "@/components/branch-start"
import { ClaimRow } from "@/components/claim-row"
import { ClientLabel } from "@/components/client-label"
import { ClientsToggle } from "@/components/clients-toggle"
import { MemberLabel } from "@/components/member-label"
import { useText } from "@/i18n/language"
import type { TimedClaim } from "@/timed-claim"
import { visibleText } from "@/visible-text"

/** The rows of more agents are collapsed at first. */
const maxExpandedClients = 5

type ActorWork = {
  name: string
  /** The oldest first. */
  claims: TimedClaim[]
  /** Stands behind the present, where no work of the actor runs. */
  note?: ReactNode
}
export type ClientWork = ActorWork & { id: string }

type Props = ActorWork & {
  agents?: ClientWork[]
  /** Also those that have no row here. */
  clientCount?: number
}

/** The work of a member, and of each of their agents below. */
export function MemberRows({
  name,
  claims,
  note,
  agents = [],
  clientCount = agents.length,
}: Props) {
  const text = useText()
  const [expandedByUser, setExpandedByUser] = useState<boolean>()
  const isExpanded = expandedByUser ?? agents.length <= maxExpandedClients
  const running = agents.flatMap((agent) =>
    agent.claims
      .filter(({ isRunning }) => isRunning)
      .map((claim) => ({ ...claim, tokenName: agent.name }))
  )
  return (
    <li>
      <ClaimRow
        label={
          <div className="flex gap-2">
            <MemberLabel name={name} />
            {agents.length > 0 && (
              <ClientsToggle
                ownerName={name}
                count={clientCount}
                isExpanded={isExpanded}
                onToggle={() => setExpandedByUser(!isExpanded)}
              />
            )}
            {agents.length > 0 && isExpanded && <BranchStart />}
          </div>
        }
        actorName={name}
        claims={claims}
        clientClaims={isExpanded ? [] : running}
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
                    <ClientLabel name={agent.name} />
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
