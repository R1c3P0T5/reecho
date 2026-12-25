import { CircleStopIcon, TimerResetIcon } from "lucide-react"
import { useState } from "react"

import { isUser } from "@/actors"
import type { Challenge } from "@/api"
import { acceptsWork, activeClaims } from "@/claims"
import {
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu"
import { useClaimControl } from "@/hooks/use-claim-control"
import { useViewer } from "@/hooks/use-viewer"
import { formatCountdown } from "@/i18n/format-duration"
import { useLanguage, useText } from "@/i18n/language"
import { serverNow } from "@/server-clock"

/** The menu items about the viewer's running work. */
export function OwnWorkItems({ challenge }: { challenge: Challenge }) {
  const text = useText()
  const { language } = useLanguage()
  const viewer = useViewer()
  const { renew, release } = useClaimControl()
  // The items must not shift under the pointer when the claim ends.
  const [own] = useState(() =>
    activeClaims(challenge.claims, serverNow()).find(({ actor }) =>
      isUser(actor, viewer.id)
    )
  )

  if (!own || !acceptsWork(challenge)) return null
  return (
    <>
      <DropdownMenuGroup>
        <DropdownMenuItem onClick={() => renew(challenge, own)}>
          <TimerResetIcon />
          {text.renewWork(formatCountdown(own.minutes * 60_000, language))}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => release(challenge, own)}>
          <CircleStopIcon />
          {text.endWork}
        </DropdownMenuItem>
      </DropdownMenuGroup>
      <DropdownMenuSeparator className="last:hidden" />
    </>
  )
}
