import { Popover as PopoverPrimitive } from "@base-ui/react/popover"

import { ClaimDescription } from "@/components/claim-description"
import { Popover, PopoverContent } from "@/components/ui/popover"
import { useText } from "@/i18n/language"
import type { TimedClaim } from "@/timed-claim"

/** Connects the blocks in the time rows to the one popover that they share. */
export const claimPopover = PopoverPrimitive.createHandle<TimedClaim>()

/** Shows what the tooltip shows, where nothing can hover. */
export function ClaimPopover() {
  const text = useText().timeRows
  return (
    <Popover handle={claimPopover}>
      {({ payload }) =>
        payload ? (
          <PopoverContent aria-label={text.workDetails}>
            <ClaimDescription timed={payload as TimedClaim} />
          </PopoverContent>
        ) : null
      }
    </Popover>
  )
}
