import { Popover as PopoverPrimitive } from "@base-ui/react/popover"
import { cn } from "cn"
import { Link } from "react-router"

import { ClaimDescription } from "@/components/claim-description"
import { buttonVariants } from "@/components/ui/button"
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
              <Link
                to={timed.to}
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "self-start border-input max-md:h-10"
                )}
              >
                {text.openChallenge}
              </Link>
            )}
          </PopoverContent>
        )
      }}
    </Popover>
  )
}
