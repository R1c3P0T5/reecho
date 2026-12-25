import { SquareTerminalIcon, UserIcon } from "lucide-react"

import { actorName } from "@/actors"
import type { Claim } from "@/api"
import { TimeLeft } from "@/components/time-left"
import { UntrustedText } from "@/components/untrusted-text"

/** Says who works on a challenge and for how long. */
export function ClaimActor({ claim }: { claim: Claim }) {
  const ActorIcon = claim.actor.client ? SquareTerminalIcon : UserIcon
  return (
    <div className="flex justify-between gap-2">
      <span className="flex min-w-0 gap-1.5 text-foreground">
        <ActorIcon className="mt-1 size-3 shrink-0" aria-hidden="true" />
        <span className="wrap-anywhere">
          <UntrustedText>{actorName(claim.actor)}</UntrustedText>
        </span>
      </span>
      <TimeLeft claim={claim} />
    </div>
  )
}
