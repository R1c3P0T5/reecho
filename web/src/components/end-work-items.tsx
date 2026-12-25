import { CircleStopIcon } from "lucide-react"
import { useState } from "react"

import { actorName } from "@/actors"
import type { Challenge } from "@/api"
import {
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu"
import { useClaimControl } from "@/hooks/use-claim-control"
import { useReleasableClaims } from "@/hooks/use-releasable-claims"
import { useText } from "@/i18n/language"
import { visibleText } from "@/visible-text"

/** The menu items that end the work of others. */
export function EndWorkItems({ challenge }: { challenge: Challenge }) {
  const text = useText()
  const { release } = useClaimControl()
  const releasable = useReleasableClaims(challenge)
  // The items must not shift under the pointer when a claim ends.
  const [claims] = useState(releasable)

  if (claims.length === 0) return null
  return (
    <>
      <DropdownMenuGroup>
        {claims.map((claim) => (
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
