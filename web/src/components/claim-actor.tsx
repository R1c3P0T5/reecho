import { actorName } from "@/actors"
import type { Claim } from "@/api"
import { ActorAvatar } from "@/components/actor-avatar"
import { MemberCard } from "@/components/member-card"
import { TimeLeft } from "@/components/time-left"
import { UntrustedText } from "@/components/untrusted-text"

type Props = {
  claim: Claim
  /** A name in a link does not open the card of the member. */
  isInLink?: boolean
}

/** Says who works on a challenge and for how long. */
export function ClaimActor({ claim, isInLink }: Props) {
  const actor = (
    <span className="flex min-w-0 gap-1.5 text-foreground">
      <span className="flex h-lh shrink-0 items-center">
        <ActorAvatar actor={claim.actor} />
      </span>
      <span className="wrap-anywhere">
        <UntrustedText>{actorName(claim.actor)}</UntrustedText>
      </span>
    </span>
  )
  return (
    <div className="flex justify-between gap-2">
      {isInLink ? (
        actor
      ) : (
        <MemberCard userId={claim.actor.user.id} className="min-w-0">
          {actor}
        </MemberCard>
      )}
      <TimeLeft claim={claim} />
    </div>
  )
}
