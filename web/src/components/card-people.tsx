import { UserXIcon } from "lucide-react"

import { isUser } from "@/actors"
import type { Challenge, Claim } from "@/api"
import { activeClaims } from "@/claims"
import { ClaimActor } from "@/components/claim-actor"
import { Button } from "@/components/ui/button"
import { UntrustedText } from "@/components/untrusted-text"
import { cardMenuButton } from "@/hooks/use-card-focus"
import { useClaimControl } from "@/hooks/use-claim-control"
import { useMemberNames } from "@/hooks/use-member-names"
import { useNow } from "@/hooks/use-now"
import { useViewer } from "@/hooks/use-viewer"
import { useText } from "@/i18n/language"
import { visibleText } from "@/visible-text"

const maxShown = 3

/** Who works on a challenge now, and who is assigned to it without working on it. */
export function CardPeople({ challenge }: { challenge: Challenge }) {
  const text = useText()
  const memberNames = useMemberNames()
  const now = useNow()
  const viewer = useViewer()
  const claims = activeClaims(challenge.claims, now)
  const idle = challenge.assignees.flatMap((id) =>
    claims.some(({ actor }) => actor.user.id === id)
      ? []
      : (memberNames.get(id) ?? [])
  )
  return (
    <>
      {claims.length > 0 && (
        <ul aria-label={text.workingNow} className="flex flex-col gap-1">
          {claims.slice(0, maxShown).map((claim) => (
            <li
              key={claim.id}
              className="flex items-center justify-between gap-2"
            >
              <ClaimActor claim={claim} />
              {isUser(claim.actor, viewer.id) && (
                <EndOwnWork challenge={challenge} claim={claim} />
              )}
            </li>
          ))}
        </ul>
      )}
      {claims.length > maxShown && (
        <p>{text.moreWorking(claims.length - maxShown)}</p>
      )}
      {/* An open card tells its earlier work instead. */}
      {challenge.state === "stuck" && claims.length === 0 && (
        <p className="flex items-center gap-1.5 text-foreground">
          <UserXIcon className="size-3 shrink-0" aria-hidden="true" />
          {text.unclaimed}
        </p>
      )}
      {idle.length > 0 && (
        <p className="line-clamp-2">
          {text.assignedTo}
          <UntrustedText>{idle.join(text.listSeparator)}</UntrustedText>
        </p>
      )}
    </>
  )
}

type OwnWork = { challenge: Challenge; claim: Claim }

function EndOwnWork({ challenge, claim }: OwnWork) {
  const text = useText()
  const { release } = useClaimControl()
  return (
    <Button
      variant="ghost"
      size="xs"
      // Above the link that covers the card.
      className="relative z-10 text-foreground"
      aria-label={text.labelled(text.endWork) + visibleText(challenge.name)}
      onClick={() =>
        release(challenge, claim, () => cardMenuButton(challenge.id))
      }
    >
      {text.endWork}
    </Button>
  )
}
