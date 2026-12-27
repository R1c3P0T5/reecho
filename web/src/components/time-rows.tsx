import { type ReactNode, useLayoutEffect, useMemo, useRef } from "react"

import { ClaimPopover } from "@/components/claim-popover"
import { ClaimTooltip } from "@/components/claim-tooltip"
import { SharedMemberCard } from "@/components/shared-member-card"
import { TimeAxis } from "@/components/time-axis"
import { type TimeScale, TimeScaleContext } from "@/hooks/use-time-scale"
import { useWidth } from "@/hooks/use-width"
import { useText } from "@/i18n/language"
import { timeTicks } from "@/time-ticks"

const hourMs = 3_600_000
/** The time left and a title stand behind the last block, and half the label behind the end. */
const spaceAfterNow = 200
const spaceAfterEnd = 56
const tickSpace = 72
/** For the time left that stands behind a running block. */
const timeLeftSpace = 88

type Props = {
  /** How far back the rows go. Infinity goes back to the first of `times`. */
  hours: number
  /** The times in the rows that need room, also those after the present. */
  times: number[]
  /** Now, or the end once the competition is over. */
  present: number
  isNow: boolean
  /** MemberRows, or other list items with a TimeRow. */
  children: ReactNode
}

/** Rows on one time axis. They scroll sideways where the time has no space. */
export function TimeRows({ hours, times, present, isNow, children }: Props) {
  const text = useText().timeRows
  const scroller = useRef<HTMLDivElement>(null)
  const names = useRef<HTMLSpanElement>(null)
  const [plot, width] = useWidth()

  const from = Number.isFinite(hours)
    ? present - hours * hourMs
    : Math.min(present - hourMs, ...times)
  const latest = Math.max(present, ...times)
  // What lies ahead takes a quarter of the rows at most, and nothing after the end.
  const until = isNow
    ? Math.min(latest, present + (present - from) / 3)
    : present
  const hasLaterActivity = !isNow && latest > present
  const scale: TimeScale = useMemo(() => {
    const endSpace = isNow || hasLaterActivity ? spaceAfterNow : spaceAfterEnd
    const perMs = Math.max(1, width - endSpace) / (until - from)
    return {
      from,
      present,
      until,
      width,
      ticks: timeTicks(from, from + width / perMs, width / tickSpace),
      x: (time) => (time - from) * perMs,
    }
  }, [from, hasLaterActivity, isNow, present, until, width])

  // Starts with the past and the present in view, or at the first block once
  // the competition is over.
  // biome-ignore lint/correctness/useExhaustiveDependencies: only another width or range sets the position again
  useLayoutEffect(() => {
    const area = scroller.current
    if (!area || !names.current) return
    // The column of names covers the left of the rows.
    const visible = area.clientWidth - names.current.offsetWidth
    const ahead =
      until > present ? scale.x(until) - scale.x(present) + timeLeftSpace : 0
    // The present gives way to the time left of running work, to a limit.
    const nowAt = Math.max(
      visible * 0.4,
      Math.min(visible * 0.75, visible - ahead)
    )
    area.scrollTo({ left: isNow ? scale.x(present) - nowAt : 0 })
  }, [width, hours])

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div
        ref={scroller}
        className="scroll-pl-44 overflow-x-auto border-line/70 border-b"
      >
        <SharedMemberCard>
          <TimeScaleContext value={scale}>
            {/* The gap keeps an outline at the start of the axis out from under the names. */}
            <div className="group/rows isolate grid min-w-176 gap-x-1 [--branch-left:--spacing(8)] grid-cols-[8rem_minmax(0,1fr)] supporting-text has-data-clients-toggle:grid-cols-[9.5rem_minmax(0,1fr)] sm:grid-cols-[9rem_minmax(0,1fr)] sm:has-data-clients-toggle:grid-cols-[11rem_minmax(0,1fr)]">
              <span ref={names} className="sticky left-0 z-10 bg-background" />
              <div ref={plot} className="overflow-hidden">
                {width > 0 && <TimeAxis isNow={isNow} />}
              </div>
              {/* Also without a width, as the rows set the columns that the width depends on. */}
              <ul className="contents *:col-span-full *:grid *:grid-cols-subgrid *:border-line/70 *:border-t">
                {children}
              </ul>
            </div>
          </TimeScaleContext>
        </SharedMemberCard>
        <ClaimTooltip />
        <ClaimPopover />
      </div>
      {hasLaterActivity && (
        <p className="supporting-text text-muted-foreground">
          {text.laterActivity}
        </p>
      )}
    </div>
  )
}
