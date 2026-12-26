import type { Claim } from "@/api"
import type { MapNode } from "@/finding-graph"
import { type Layout, layoutMap } from "@/map-layout"

/** How much each node shows, the least first. The text keeps its size at every level. */
export const mapLevels = ["number", "line", "card"] as const
export type MapLevel = (typeof mapLevels)[number]

/** The next level towards more, or with -1 towards less. Undefined past either end. */
export const levelBeside = (
  level: MapLevel,
  by: 1 | -1
): MapLevel | undefined => mapLevels[mapLevels.indexOf(level) + by]

/** A node is as wide as the map lets it be, between these. */
export const nodeWidths: Record<MapLevel, { min: number; max: number }> = {
  number: { min: 56, max: 56 },
  line: { min: 112, max: 176 },
  card: { min: 120, max: 168 },
}

/** Enough for a finger. */
const smallHeight = 40
const cardHeight = 82
const claimHeight = 26
const flagsCardHeight = 56
const lineHeight = 20
export const filesShown = 2
/** As high as the frame gets before it scrolls. */
const maxHeight = 560
/** How many frames wide a map can open. The cut at the edge shows that there is more. */
const openingWidths = 2.5

export type MapDrawing = {
  nodes: MapNode[]
  layout: Layout
  level: MapLevel
  /** The claims that run, by the number of the finding. */
  claims: Map<number, Claim[]>
  /** Changes with what the user asks to see, not with the data. */
  view: string
}

function heightOf(node: MapNode, level: MapLevel, isWorkedOn: boolean): number {
  if (level !== "card") return smallHeight
  if (node.kind === "flags") return flagsCardHeight
  if (node.kind === "finding") {
    return cardHeight + (isWorkedOn ? claimHeight : 0)
  }
  const lines =
    Number(Boolean(node.connection)) +
    Math.min(node.files.length, filesShown) +
    Number(node.files.length > filesShown)
  return Math.max(smallHeight, lineHeight * (lines + 1) + 14)
}

/** A level by hand, or the one that shows the most with everything in sight. Unset as the map opens. */
export type MapChoice = MapLevel | "fit" | undefined

/** The drawing at the chosen level, or else at the one that shows the most within the room. */
export function drawingAt(
  choice: MapChoice,
  nodes: MapNode[],
  claims: Map<number, Claim[]>,
  width: number
): Omit<MapDrawing, "view"> {
  const flags = new Set(
    nodes.filter(({ kind }) => kind === "flags").map(({ id }) => id)
  )
  const draw = (level: MapLevel) => {
    const items = nodes.map((node) => ({
      id: node.id,
      premises: node.premises,
      height: heightOf(
        node,
        level,
        node.kind === "finding" && claims.has(node.finding.number)
      ),
    }))
    const { min, max } = nodeWidths[level]
    let layout = layoutMap(items, flags, min)
    const spare = Math.floor((width - layout.width) / layout.columns)
    if (spare > 0 && min < max) {
      layout = layoutMap(items, flags, Math.min(max, min + spare))
    }
    return { nodes, claims, level, layout }
  }
  if (choice && choice !== "fit") return draw(choice)
  const room = choice === "fit" ? width : width * openingWidths
  // The level with the narrowest nodes tells how much room the lines take.
  const smallest = draw(mapLevels[0])
  const { columns } = smallest.layout
  const lines = smallest.layout.width - columns * nodeWidths[smallest.level].min
  for (const level of mapLevels.slice(1).reverse()) {
    // A layout takes time, so a level that cannot fit gets none.
    if (columns * nodeWidths[level].min + lines > room) continue
    const drawn = draw(level)
    if (drawn.layout.width <= room && drawn.layout.height <= maxHeight) {
      return drawn
    }
  }
  return smallest
}

/** Whether "Fit" would change nothing. */
export const isFit = (
  choice: MapChoice,
  { level, layout }: Pick<MapDrawing, "level" | "layout">,
  width: number
) =>
  choice === "fit" ||
  (choice === undefined &&
    (level === mapLevels[0] ||
      (layout.width <= width && layout.height <= maxHeight)))
