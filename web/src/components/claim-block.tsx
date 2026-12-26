import { cn } from "cn"
import { SquareTerminalIcon } from "lucide-react"

import { claimPopover } from "@/components/claim-popover"
import { claimTooltip } from "@/components/claim-tooltip"
import { TimeLeft } from "@/components/time-left"
import { PopoverTrigger } from "@/components/ui/popover"
import { TooltipTrigger } from "@/components/ui/tooltip"
import { UntrustedText } from "@/components/untrusted-text"
import { useDescribeClaim } from "@/hooks/use-describe-claim"
import { useTimeScale } from "@/hooks/use-time-scale"
import { useText } from "@/i18n/language"
import type { TimedClaim } from "@/timed-claim"

const leastIconWidth = 26
const leastTitledWidth = 44
/** Beside an icon, which takes 20 px. */
const leastTitledWidthWithIcon = 64

type Props = {
  timed: TimedClaim
  actorName: string
  left: number
  width: number
  /** Where a press opens the details, which is wider than a short block. */
  targetLeft: number
  targetWidth: number
  top: number
  /** Puts the title of a short block behind it. */
  isTitledOutside: boolean
  /** Ends before its claim did, to leave the line to the next block. */
  isCut: boolean
  isTabStop: boolean
}

/** The work of a claim, weaker from now on while it runs. Shows its details on a press. */
export function ClaimBlock({
  timed,
  actorName,
  left,
  width,
  targetLeft,
  targetWidth,
  top,
  isTitledOutside,
  isCut,
  isTabStop,
}: Props) {
  const { x, present, until, width: rowWidth } = useTimeScale()
  const { claim, end, isRunning, look, title, clientName, elementId } = timed
  const { icon } = look
  const describe = useDescribeClaim()
  const text = useText()
  const isTitledInside =
    !isTitledOutside &&
    width >= (icon ? leastTitledWidthWithIcon : leastTitledWidth)
  const elapsedWidth = Math.max(0, x(present) - left)

  return (
    <li>
      <TooltipTrigger
        id={elementId}
        handle={claimTooltip}
        payload={timed}
        delay={100}
        tabIndex={isTabStop ? 0 : -1}
        aria-label={
          text.labelled(actorName) + describe(timed).join(text.listSeparator)
        }
        render={<PopoverTrigger handle={claimPopover} payload={timed} />}
        className="group/block absolute h-6 min-h-0 min-w-0 outline-none"
        style={{ left: targetLeft, width: targetWidth, top }}
      >
        <span
          className={cn(
            "absolute inset-y-0 flex items-center gap-1.5 overflow-hidden whitespace-nowrap rounded-sm outline-foreground forced-colors:border group-hover/block:outline-2 group-focus-visible/block:outline-2 group-focus-visible/block:outline-ring",
            width >= leastIconWidth && "px-1.5",
            "bg-background",
            isRunning && "font-medium",
            // It goes on longer than the block shows.
            (end > until || isCut) && "rounded-r-none"
          )}
          style={{ left: left - targetLeft, width }}
        >
          <span
            className={cn(
              "absolute inset-0 rounded-[inherit]",
              look.color,
              !isRunning && look.ended,
              isRunning && clientName && "border border-current"
            )}
          >
            {isRunning && (
              <>
                <span
                  className={cn("absolute inset-y-0 left-0", look.elapsed)}
                  style={{ width: elapsedWidth }}
                />
                <span
                  className={cn("absolute inset-y-0 right-0", look.rest)}
                  style={{ left: elapsedWidth }}
                />
              </>
            )}
          </span>
          {icon && width >= leastIconWidth && (
            <icon.Icon
              className={cn("relative size-3.5 shrink-0", icon.className)}
              aria-hidden="true"
            />
          )}
          {isTitledInside && (
            <span className="relative truncate">
              <UntrustedText>{title}</UntrustedText>
            </span>
          )}
        </span>
      </TooltipTrigger>
      {isRunning && (
        <span
          className="pointer-events-none absolute flex gap-2 whitespace-nowrap leading-6"
          style={{
            left: left + width + 6,
            top,
            maxWidth: rowWidth - left - width - 6,
          }}
        >
          {clientName && (
            <SquareTerminalIcon
              className="mt-1.25 size-3.5 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
          )}
          <TimeLeft claim={claim} />
          {isTitledOutside && (
            <span className="truncate font-medium">
              <UntrustedText>{title}</UntrustedText>
            </span>
          )}
        </span>
      )}
    </li>
  )
}
