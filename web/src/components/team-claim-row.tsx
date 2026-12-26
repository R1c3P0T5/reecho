import type { TeamClaim } from "@/api"
import { ActorLabel } from "@/components/actor-label"
import { ClientAvatar } from "@/components/client-avatar"
import { NameLink } from "@/components/name-link"
import { TimeLeft } from "@/components/time-left"
import { UntrustedText } from "@/components/untrusted-text"

/** A claimed challenge, the client that works on it and the time left. */
export function TeamClaimRow({ claim }: { claim: TeamClaim }) {
  const { challenge, actor, expires_at } = claim
  return (
    <li className="flex justify-between gap-3 py-0.5">
      <span className="flex min-w-0 flex-wrap items-center gap-x-2">
        <NameLink to={`/challenges/${challenge.id}`} className="wrap-anywhere">
          <UntrustedText>{challenge.name}</UntrustedText>
        </NameLink>
        {actor.client && (
          <span className="text-muted-foreground">
            <ActorLabel
              avatar={<ClientAvatar ownerId={actor.user.id} />}
              name={actor.client.name}
            />
          </span>
        )}
      </span>
      <span className="text-muted-foreground">
        <TimeLeft claim={{ expires_at }} />
      </span>
    </li>
  )
}
