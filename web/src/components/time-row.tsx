import type { ReactNode } from "react"

import { useTimeScale } from "@/hooks/use-time-scale"

const lineHeight = 28

/** Where a line of a row starts. What stands on it is 24 px high. */
export const lineTop = (line: number) => line * lineHeight + 2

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
      <div className="sticky left-0 z-10 bg-background in-data-nested:py-1 py-2 pr-3 leading-6 group-has-data-clients-toggle/rows:pl-6">
        {label}
      </div>
      <div className="relative in-data-nested:py-0.5 py-1.5">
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
          style={{ height: Math.max(1, lineCount) * lineHeight }}
        >
          {children}
        </div>
      </div>
    </>
  )
}
