import { createContext, use } from "react"

/** Places times in the rows. */
export type TimeScale = {
  from: number
  /** Now, or the end once the competition is over. */
  present: number
  /** Where blocks end at the latest. */
  until: number
  width: number
  ticks: number[]
  x: (time: number) => number
}

export const TimeScaleContext = createContext<TimeScale | undefined>(undefined)

/** Works only below TimeRows. */
export function useTimeScale() {
  const scale = use(TimeScaleContext)
  if (!scale) throw new Error("no time scale outside TimeRows")
  return scale
}
