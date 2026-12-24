import { actorName, isUser } from "@/actors"
import type { Challenge } from "@/api"
import { acceptsWork, activeClaims } from "@/claims"
import {
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu"
import { cardMenuButton } from "@/hooks/use-card-focus"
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
  const own = claims.find(({ actor }) => isUser(actor, viewer.id))
  const releasable = claims.filter(
    (claim) =>
      claim !== own && (viewer.isCaptain || claim.actor.user.id === viewer.id)
  )

  if (!acceptsWork(challenge)) return null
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
          <DropdownMenuItem
            // Starting the work can move the card, which gets a new button there.
            onClick={() =>
              openClaimDialog(challenge, {
                elementToFocus: () => cardMenuButton(challenge.id),
              })
            }
          >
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
      <DropdownMenuSeparator className="last:hidden" />
    </>
  )
}
