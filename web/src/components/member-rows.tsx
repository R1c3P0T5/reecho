import { type ReactNode, useState } from "react"
import { BranchStart } from "@/components/branch-start"
import { ClaimRow } from "@/components/claim-row"
import { ClientLabel } from "@/components/client-label"
import { ClientsToggle } from "@/components/clients-toggle"
import { MemberCard } from "@/components/member-card"
import { MemberLabel } from "@/components/member-label"
import { useText } from "@/i18n/language"
import type { TimedClaim } from "@/timed-claim"
import { visibleText } from "@/visible-text"

/** The rows of more clients are collapsed at first. */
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
  userId: string
  clients?: ClientWork[]
  /** Also those that have no row here. */
  clientCount?: number
}

/** The work of a member, and of each of their clients below. */
export function MemberRows({
  userId,
  name,
  claims,
  note,
  clients = [],
  clientCount = clients.length,
}: Props) {
  const text = useText()
  const [expandedByUser, setExpandedByUser] = useState<boolean>()
  const isExpanded = expandedByUser ?? clients.length <= maxExpandedClients
  const running = clients.flatMap((client) =>
    client.claims
      .filter(({ isRunning }) => isRunning)
      .map((claim) => ({ ...claim, clientName: client.name }))
  )
  return (
    <li>
      <ClaimRow
        label={
          <div className="flex gap-2">
            <MemberCard
              userId={userId}
              className="min-w-0"
              // The toggle of the clients covers the label.
              onPress={
                clients.length > 0
                  ? () => setExpandedByUser(!isExpanded)
                  : undefined
              }
            >
              <MemberLabel userId={userId} name={name} />
            </MemberCard>
            {clients.length > 0 && (
              <ClientsToggle
                ownerName={name}
                count={clientCount}
                isExpanded={isExpanded}
                onToggle={() => setExpandedByUser(!isExpanded)}
              />
            )}
            {clients.length > 0 && isExpanded && <BranchStart />}
          </div>
        }
        actorName={name}
        claims={claims}
        clientClaims={isExpanded ? [] : running}
        note={note}
      />
      {clients.length > 0 && isExpanded && (
        <ul
          data-nested
          className="col-span-full grid grid-cols-subgrid *:col-span-full *:grid *:grid-cols-subgrid"
        >
          {clients.map((client) => (
            <li key={client.id} className="group/client">
              <ClaimRow
                label={
                  <div className="pl-5">
                    <ClientLabel ownerId={userId} name={client.name} />
                  </div>
                }
                actorName={text.clientOf(
                  visibleText(client.name),
                  visibleText(name)
                )}
                claims={client.claims}
                note={client.note}
              />
            </li>
          ))}
        </ul>
      )}
    </li>
  )
}
