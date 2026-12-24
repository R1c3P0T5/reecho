import type { Challenge, Claim } from "@/api"
import { activeClaims, actorName } from "@/claims"
import {
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu"
import { useClaimControl } from "@/hooks/use-claim-control"
import { useNow } from "@/hooks/use-now"
import { useViewer } from "@/hooks/use-viewer"
import { formatCountdown } from "@/i18n/format-duration"
import { useLanguage, useText } from "@/i18n/language"
import { visibleText } from "@/visible-text"

/** The menu items about the work on a challenge. */
export function ClaimActions({ challenge }: { challenge: Challenge }) {
  const text = useText()
  const { language } = useLanguage()
  const viewer = useViewer()
  const { openClaimDialog, renew, release } = useClaimControl()
  const claims = activeClaims(challenge.claims, useNow())
  const isByViewer = ({ actor }: Claim) => actor.user.id === viewer.id
  const own = claims.find((claim) => isByViewer(claim) && !claim.actor.agent)
  const releasable = claims.filter(
    (claim) => claim !== own && (viewer.isCaptain || isByViewer(claim))
  )

  if (challenge.state === "solved" || challenge.state === "closed") return null
  return (
    <>
      <DropdownMenuGroup>
        {own ? (
          <>
            <DropdownMenuItem onClick={() => renew(challenge, own)}>
              {text.renewWork(formatCountdown(own.minutes * 60_000, language))}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => release(challenge, own)}>
              {text.endWork}
            </DropdownMenuItem>
          </>
        ) : (
          <DropdownMenuItem onClick={() => openClaimDialog(challenge)}>
            {text.startWork}
          </DropdownMenuItem>
        )}
        {releasable.map((claim) => (
          <DropdownMenuItem
            key={claim.id}
            className="wrap-anywhere"
            onClick={() => release(challenge, claim)}
          >
            {text.endWorkOf(visibleText(actorName(claim.actor)))}
          </DropdownMenuItem>
        ))}
      </DropdownMenuGroup>
      <DropdownMenuSeparator />
    </>
  )
}
