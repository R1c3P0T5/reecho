import { cn } from "cn"
import { useMemo } from "react"

import { type Box, maxLanes, type Relation, routesOf } from "@/finding-routes"

const width = 56
const laneWidth = 8
const nearestLane = 16
const radius = 5

type Props = {
  relations: Relation[]
  boxes: Map<number, Box>
  /** The finding whose lines stand out. */
  subject?: number
  /** Those that lines lead to only faintly. */
  closed: ReadonlySet<number>
}

/** Arrows from each finding to those that build on it, left of the list. The texts of the findings say the same. */
export function RelationLines({ relations, boxes, subject, closed }: Props) {
  const isOwn = ({ from, to }: Relation) => from === subject || to === subject
  const all = useMemo(() => routesOf(relations, boxes), [relations, boxes])
  // More lanes than fit would only be noise.
  const routes = all.every(({ lane }) => lane < maxLanes)
    ? all
    : routesOf(relations.filter(isOwn), boxes)
  const ordered = routes.toSorted((a, b) => Number(isOwn(a)) - Number(isOwn(b)))

  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute top-0 left-0 h-full w-14"
    >
      {ordered.map((route) => {
        const { from, to, start, end, lane } = route
        const x = width - nearestLane - Math.min(lane, maxLanes - 1) * laneWidth
        const turn = Math.min(radius, (end - start) / 2)
        return (
          <g
            key={`${from}-${to}`}
            className={cn(
              isOwn(route) ? "text-foreground" : "text-input",
              closed.has(to) && "[stroke-dasharray:2_3]"
            )}
          >
            <path
              d={`M${width} ${start}H${x + turn}Q${x} ${start} ${x} ${start + turn}V${end - turn}Q${x} ${end} ${x + turn} ${end}H${width - 5}`}
              fill="none"
              stroke="currentColor"
              strokeWidth={isOwn(route) ? 1.5 : 1}
            />
            <path d={`M${width - 1} ${end}l-7 -3.5v7z`} fill="currentColor" />
          </g>
        )
      })}
    </svg>
  )
}
