import { CircleStopIcon, PlayIcon, TimerResetIcon } from "lucide-react"
import { useState } from "react"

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
import { useViewer } from "@/hooks/use-viewer"
import { formatCountdown } from "@/i18n/format-duration"
import { useLanguage, useText } from "@/i18n/language"
import { serverNow } from "@/server-clock"
import { visibleText } from "@/visible-text"

/** The menu items about the work on a challenge. */
export function ClaimActions({ challenge }: { challenge: Challenge }) {
  const text = useText()
  const { language } = useLanguage()
  const viewer = useViewer()
  const { start, renew, release } = useClaimControl()
  // The items must not shift under the pointer when a claim ends.
  const [claims] = useState(() => activeClaims(challenge.claims, serverNow()))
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
              <TimerResetIcon />
              {text.renewWork(formatCountdown(own.minutes * 60_000, language))}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => release(challenge, own)}>
              <CircleStopIcon />
              {text.endWork}
            </DropdownMenuItem>
          </>
        ) : (
          <DropdownMenuItem
            // Starting the work can move the card, which gets a new button there.
            onClick={() =>
              start(challenge, {
                elementToFocus: () => cardMenuButton(challenge.id),
              })
            }
          >
            <PlayIcon />
            {text.startWork}
          </DropdownMenuItem>
        )}
        {releasable.map((claim) => (
          <DropdownMenuItem
            key={claim.id}
            className="wrap-anywhere"
            onClick={() => release(challenge, claim)}
          >
            <CircleStopIcon />
            {text.endWorkOf(visibleText(actorName(claim.actor)))}
          </DropdownMenuItem>
        ))}
      </DropdownMenuGroup>
      <DropdownMenuSeparator className="last:hidden" />
    </>
  )
}
