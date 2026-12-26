import type { Claim } from "@/api"
import type { MapNode } from "@/finding-graph"
import { type Layout, layoutMap } from "@/map-layout"

const nodeWidth = 168
/** Enough for a finger. */
const smallHeight = 40
const cardHeight = 82
const claimHeight = 26
const flagsCardHeight = 56
const lineHeight = 20
export const filesShown = 2

export type MapDrawing = {
  nodes: MapNode[]
  layout: Layout
  /** The node that the map opens at, if it does not show whole. */
  focus: string
  /** The claims that run, by the number of the finding. */
  claims: Map<number, Claim[]>
  /** Changes with what the user asks to see, not with the data. */
  view: string
}

function heightOf(node: MapNode, isWorkedOn: boolean): number {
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

/** Where the nodes and lines go. */
export function placeMap(
  nodes: MapNode[],
  claims: Map<number, Claim[]>
): Layout {
  const flags = new Set(
    nodes.filter(({ kind }) => kind === "flags").map(({ id }) => id)
  )
  const items = nodes.map((node) => ({
    id: node.id,
    premises: node.premises,
    height: heightOf(
      node,
      node.kind === "finding" && claims.has(node.finding.number)
    ),
  }))
  return layoutMap(items, flags, nodeWidth)
}
