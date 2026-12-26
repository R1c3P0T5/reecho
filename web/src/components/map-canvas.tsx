import { type SyntheticEvent, useMemo, useState } from "react"

import type { Claim } from "@/api"
import { MapChallenge } from "@/components/map-challenge"
import { MapFinding } from "@/components/map-finding"
import { MapFlags } from "@/components/map-flags"
import { MapTooltip } from "@/components/map-tooltip"
import { MapWires } from "@/components/map-wires"
import { challengeNodeId, lineOf } from "@/finding-graph"
import type { MapDrawing } from "@/map-drawing"
import type { Link } from "@/map-layout"

const noClaims: Claim[] = []

/** The node that the pointer or the focus is on. */
type Subject = { id: string; isCut: boolean }

/** Below this scale the text of a node is hard to read. */
const smallScale = 0.75

function subjectAt({
  target,
  currentTarget,
}: SyntheticEvent): Subject | undefined {
  const node = (target as Element).closest<HTMLElement>("[data-node]")
  const id = node?.dataset.node
  // Everything follows from the challenge, so its line says nothing.
  if (!node || !id || id === challengeNodeId) return undefined
  const title = node.querySelector("[data-title]")
  const map = currentTarget as HTMLElement
  const isCut =
    map.getBoundingClientRect().width < map.offsetWidth * smallScale ||
    (title !== null && title.scrollHeight > title.clientHeight)
  return { id, isCut }
}

/** Draws the nodes and lines. The one under the pointer or with the focus has its line stand out. */
export function MapCanvas({ drawing }: { drawing: MapDrawing }) {
  const { nodes, layout, claims } = drawing
  const [hovered, setHovered] = useState<Subject>()
  const [focused, setFocused] = useState<Subject>()
  const [dismissed, setDismissed] = useState<string>()
  const { id: subject, isCut } = hovered ?? focused ?? {}
  const told = nodes.find((node) => node.id === subject)
  const toldBox = subject ? layout.boxes.get(subject) : undefined

  // The pointer changes only the lines, not the many nodes.
  const list = useMemo(() => {
    const placed = nodes.flatMap((node) => {
      const box = layout.boxes.get(node.id)
      return box ? [{ node, box }] : []
    })
    // The keyboard goes through the layers from top to bottom, each from left to right.
    placed.sort((a, b) => a.box.y - b.box.y || a.box.x - b.box.x)
    return (
      <ul>
        {placed.map(({ node, box }) => (
          <li
            key={node.id}
            data-node={node.id}
            className="absolute"
            style={{
              left: box.x,
              top: box.y,
              width: box.width,
              height: box.height,
            }}
          >
            {node.kind === "challenge" && (
              <MapChallenge connection={node.connection} files={node.files} />
            )}
            {node.kind === "finding" && (
              <MapFinding
                finding={node.finding}
                claims={claims.get(node.finding.number) ?? noClaims}
                isPremiseOverturned={node.isPremiseOverturned}
              />
            )}
            {node.kind === "flags" && (
              <MapFlags status={node.status} flags={node.flags} />
            )}
          </li>
        ))}
      </ul>
    )
  }, [nodes, layout, claims])

  const line = useMemo(
    () => (subject ? lineOf(nodes, subject) : undefined),
    [nodes, subject]
  )
  const closed = useMemo(
    () =>
      new Set(
        nodes
          .filter(
            (node) =>
              node.kind === "finding" && node.finding.status === "closed"
          )
          .map(({ id }) => id)
      ),
    [nodes]
  )
  const isLit = ({ from, to }: Link) =>
    line !== undefined &&
    ((line.before.has(from) && line.before.has(to)) ||
      (line.after.has(from) && line.after.has(to)))

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: the events come from the links
    <div
      className="relative"
      style={{ width: layout.width, height: layout.height }}
      onPointerOver={(event) => {
        // A tap follows the link at once.
        if (event.pointerType === "touch") return
        // The tooltip is drawn elsewhere in the page, but its events arrive here too.
        if (!event.currentTarget.contains(event.target as Node)) return
        const next = subjectAt(event)
        // A dismissed tooltip comes back with the next visit.
        if (next?.id !== dismissed) setDismissed(undefined)
        setHovered(next)
      }}
      onPointerLeave={() => {
        setHovered(undefined)
        setDismissed(undefined)
      }}
      // A press can start a drag, which moves the node from under the tooltip.
      onPointerDown={() => setHovered(undefined)}
      onFocus={(event) => {
        setDismissed(undefined)
        if (!event.target.matches(":focus-visible")) return
        setFocused(subjectAt(event))
      }}
      onBlur={() => setFocused(undefined)}
    >
      <MapWires
        layout={layout}
        isLit={isLit}
        isFaint={({ to }) => closed.has(to)}
      />
      {list}
      {isCut &&
        subject !== dismissed &&
        told?.kind === "finding" &&
        toldBox && (
          <MapTooltip
            key={subject}
            box={toldBox}
            finding={told.finding}
            claims={claims.get(told.finding.number) ?? noClaims}
            isPremiseOverturned={told.isPremiseOverturned}
            onDismiss={() => setDismissed(subject)}
          />
        )}
    </div>
  )
}
