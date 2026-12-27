import { UserXIcon } from "lucide-react"

import type { Challenge } from "@/api"
import { activeClaims } from "@/claims"
import { ClaimActor } from "@/components/claim-actor"
import { useNow } from "@/hooks/use-now"
import { useText } from "@/i18n/language"

const maxShown = 3

/** Who works on a challenge now. */
export function CardPeople({ challenge }: { challenge: Challenge }) {
  const text = useText()
  const now = useNow()
  const claims = activeClaims(challenge.claims, now)
  return (
    <>
      {claims.length > 0 && (
        <ul aria-label={text.workingNow} className="flex flex-col gap-1">
          {claims.slice(0, maxShown).map((claim) => (
            <li key={claim.id}>
              <ClaimActor claim={claim} isInLink />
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
    </>
  )
}
