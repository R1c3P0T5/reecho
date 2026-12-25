import { actorName } from "@/actors"
import type { Claim } from "@/api"
import { ActorAvatar } from "@/components/actor-avatar"
import { TimeLeft } from "@/components/time-left"
import { UntrustedText } from "@/components/untrusted-text"

/** Says who works on a challenge and for how long. */
export function ClaimActor({ claim }: { claim: Claim }) {
  return (
    <div className="flex justify-between gap-2">
      <span className="flex min-w-0 gap-1.5 text-foreground">
        <span className="flex h-lh shrink-0 items-center">
          <ActorAvatar actor={claim.actor} />
        </span>
        <span className="wrap-anywhere">
          <UntrustedText>{actorName(claim.actor)}</UntrustedText>
        </span>
      </span>
      <TimeLeft claim={claim} />
    </div>
  )
}
