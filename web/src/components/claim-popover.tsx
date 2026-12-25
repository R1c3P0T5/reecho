import { Popover as PopoverPrimitive } from "@base-ui/react/popover"

import { ButtonLink } from "@/components/button-link"
import { ClaimDescription } from "@/components/claim-description"
import { Popover, PopoverContent } from "@/components/ui/popover"
import { useText } from "@/i18n/language"
import type { TimedClaim } from "@/timed-claim"

/** Connects the blocks in the time rows to the one popover that they share. */
export const claimPopover = PopoverPrimitive.createHandle<TimedClaim>()

/** Shows what the tooltip shows, where nothing can hover, and leads to the challenge. */
export function ClaimPopover() {
  const text = useText().timeRows
  return (
    <Popover handle={claimPopover}>
      {({ payload }) => {
        if (!payload) return null
        const timed = payload as TimedClaim
        return (
          <PopoverContent aria-label={text.workDetails}>
            <ClaimDescription timed={timed} />
            {timed.to && (
              <ButtonLink to={timed.to} size="sm" className="self-start">
                {text.openChallenge}
              </ButtonLink>
            )}
          </PopoverContent>
        )
      }}
    </Popover>
  )
}
