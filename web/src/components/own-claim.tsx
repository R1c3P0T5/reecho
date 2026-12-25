import type { TeamClaim } from "@/api"
import { ActorLabel } from "@/components/actor-label"
import { ClientAvatar } from "@/components/client-avatar"
import { NameLink } from "@/components/name-link"
import { TimeLeft } from "@/components/time-left"
import { UntrustedText } from "@/components/untrusted-text"

type Props = {
  claim: TeamClaim
  competition: { name: string; team?: string }
}

export function OwnClaim({
  claim: { challenge, actor, expires_at },
  competition,
}: Props) {
  return (
    // The link of the name covers the row.
    <li className="relative flex justify-between gap-4 py-2 hover:bg-muted">
      <div className="min-w-0">
        <p className="wrap-anywhere font-medium">
          <NameLink
            to={`/challenges/${challenge.id}`}
            className="after:absolute after:inset-0"
          >
            <UntrustedText>{challenge.name}</UntrustedText>
          </NameLink>
        </p>
        <div className="flex flex-wrap gap-x-3 text-muted-foreground">
          <span className="wrap-anywhere">
            <UntrustedText>{competition.name}</UntrustedText>
          </span>
          {competition.team && (
            <span className="wrap-anywhere">
              <UntrustedText>{competition.team}</UntrustedText>
            </span>
          )}
          {actor.client && (
            <ActorLabel
              avatar={<ClientAvatar ownerId={actor.user.id} />}
              name={actor.client.name}
            />
          )}
        </div>
      </div>
      <span className="text-muted-foreground">
        <TimeLeft claim={{ expires_at }} />
      </span>
    </li>
  )
}
