import type { ReactNode } from "react"

import { useTimeScale } from "@/hooks/use-time-scale"

/** What stands on a line is 24 px high. */
const linePitch = 26
const lineGap = linePitch - 24

/** Where a line of a row starts. */
export const lineTop = (line: number) => line * linePitch

type Props = {
  label: ReactNode
  /** How many lines the content takes. */
  lineCount: number
  /** Placed with useTimeScale() and lineTop(). */
  children: ReactNode
}

/** The content of an item in TimeRows. Rows in a nested list stand closer. */
export function TimeRow({ label, lineCount, children }: Props) {
  const { x, present, ticks } = useTimeScale()
  return (
    <>
      <div className="peer sticky left-0 z-10 bg-background in-data-nested:py-px py-1 pr-3 leading-6 max-md:has-data-clients-toggle:py-2 group-has-data-clients-toggle/rows:pl-6">
        {label}
      </div>
      <div className="relative in-data-nested:py-px py-1 max-md:peer-has-data-clients-toggle:py-2">
        {ticks.map((time) => (
          <span
            key={time}
            className="absolute inset-y-0 border-border/60 border-l"
            style={{ left: x(time) }}
          />
        ))}
        <span
          className="absolute inset-y-0 border-foreground border-l"
          style={{ left: x(present) }}
        />
        <div
          className="relative"
          style={{ height: Math.max(1, lineCount) * linePitch - lineGap }}
        >
          {children}
        </div>
      </div>
    </>
  )
}
