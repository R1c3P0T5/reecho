import type { ReactNode } from "react"

type Props = {
  /** How many competitions the list has. */
  count: number
  children: ReactNode
}

/** The list of running competitions, which looks the same wherever it is. */
export function RunningCompetitionList({ count, children }: Props) {
  return (
    <ul
      // With three or more, those after the first take less room.
      data-crowded={count >= 3 || undefined}
      className="divide-y border-y [--bar-width:100%] [--numbers-basis:100%] [--title-width:100%] *:py-4 data-crowded:[&>li+li]:[--bar-width:20rem] data-crowded:[&>li+li_h3]:text-base"
    >
      {children}
    </ul>
  )
}
