import type { ReactNode, Ref } from "react"

import type { Claim } from "@/api"
import { claimsByMember } from "@/claims"
import { BranchStart } from "@/components/branch-start"
import { ClaimItem } from "@/components/claim-item"
import { ClientLabel } from "@/components/client-label"
import { MemberCard } from "@/components/member-card"
import { MemberLabel } from "@/components/member-label"
import { useViewer } from "@/hooks/use-viewer"

type Props = {
  /** Those that run. An actor has one of them at most. */
  claims: Claim[]
  /** The work of the viewer. */
  ownItem?: Ref<HTMLDivElement>
  /** Stands below the work of the viewer. */
  ownActions?: ReactNode
}

/** Who works on a challenge now, with the clients below their owners. */
export function WorkingMembers({ claims, ownItem, ownActions }: Props) {
  const viewer = useViewer()
  return (
    <ul className="flex flex-col gap-1 text-muted-foreground leading-6 [--branch-left:--spacing(2)]">
      {claimsByMember(claims).map(({ user, own: [ownClaim], clients }) => {
        const label = (
          <MemberCard userId={user.id} className="min-w-0">
            <MemberLabel userId={user.id} name={user.name} />
          </MemberCard>
        )
        return (
          <li key={user.id}>
            <div className="relative pt-2">
              {ownClaim ? (
                <ClaimItem
                  ref={user.id === viewer.id ? ownItem : undefined}
                  label={label}
                  claim={ownClaim}
                />
              ) : (
                label
              )}
              {ownClaim && user.id === viewer.id && ownActions}
              {clients.length > 0 && <BranchStart />}
            </div>
            {clients.length > 0 && (
              <ul>
                {clients.map(({ id, name, claims: [claim] }) => (
                  <li key={id} className="group/client relative pt-1 pl-5">
                    <ClaimItem
                      label={<ClientLabel ownerId={user.id} name={name} />}
                      claim={claim}
                    />
                  </li>
                ))}
              </ul>
            )}
          </li>
        )
      })}
    </ul>
  )
}
