/** The finding `to` is based on `from`. */
export type Relation = { from: number; to: number }

export type Box = { top: number; height: number }

export type Route = Relation & {
  /** Where the line leaves its finding, where it arrives, and the distance of its lane from the findings. */
  start: number
  end: number
  lane: number
}

export const maxLanes = 5

const middle = ({ top, height }: Box) => top + height / 2

/** Lines that arrive and leave at one finding stand apart by twice this. */
const portOffset = 4

/** Gives each finding that leads to others one lane, the shortest ones nearest to the findings. */
export function routesOf(relations: Relation[], boxes: Map<number, Box>) {
  const drawn = relations.filter(
    ({ from, to }) => boxes.has(from) && boxes.has(to)
  )
  const sources = new Set(drawn.map(({ from }) => from))
  const targets = new Set(drawn.map(({ to }) => to))
  const yOf = (number: number, offset: number) => {
    const isBoth = sources.has(number) && targets.has(number)
    return middle(boxes.get(number) as Box) + (isBoth ? offset : 0)
  }

  const trunks = [...sources].map((from) => {
    const ends = drawn
      .filter((relation) => relation.from === from)
      .map(({ to }) => ({ to, y: yOf(to, -portOffset) }))
    const start = yOf(from, portOffset)
    return { from, start, ends, last: Math.max(...ends.map(({ y }) => y)) }
  })
  trunks.sort((a, b) => a.last - a.start - (b.last - b.start))

  const lanes: { start: number; last: number }[][] = []
  return trunks.flatMap(({ from, start, last, ends }): Route[] => {
    let lane = lanes.findIndex((taken) =>
      taken.every((other) => other.last < start || last < other.start)
    )
    if (lane < 0) lane = lanes.push([]) - 1
    lanes[lane].push({ start, last })
    return ends.map(({ to, y }) => ({ from, to, start, end: y, lane }))
  })
}
