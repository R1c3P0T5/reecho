import { Tooltip as TooltipPrimitive } from "@base-ui/react/tooltip"

import { ClaimDescription } from "@/components/claim-description"
import { Tooltip, TooltipContent } from "@/components/ui/tooltip"
import type { TimedClaim } from "@/timed-claim"

/** Connects the blocks in the time rows to the one tooltip that they share. */
export const claimTooltip = TooltipPrimitive.createHandle<TimedClaim>()

export function ClaimTooltip() {
  return (
    <Tooltip handle={claimTooltip}>
      {({ payload }) =>
        payload ? (
          <TooltipContent>
            <ClaimDescription timed={payload as TimedClaim} />
          </TooltipContent>
        ) : null
      }
    </Tooltip>
  )
}
