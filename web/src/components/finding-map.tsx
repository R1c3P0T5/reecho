import { type ReactNode, useId, useMemo, useRef, useState } from "react"

import type { Claim, FullChallenge } from "@/api"
import { activeClaims } from "@/claims"
import { FilterToggle } from "@/components/filter-toggle"
import { FindingViewHeader } from "@/components/finding-view-header"
import { MapFrame } from "@/components/map-frame"
import { MapZoom } from "@/components/map-zoom"
import { findingGraph } from "@/finding-graph"
import { withStatus } from "@/findings"
import { useClosedOnMap } from "@/hooks/use-closed-on-map"
import { useKeptNode } from "@/hooks/use-kept-node"
import { useNow } from "@/hooks/use-now"
import { useWidth } from "@/hooks/use-width"
import { useText } from "@/i18n/language"
import { drawingAt, isFit, levelBeside, type MapChoice } from "@/map-drawing"
import type { Position } from "@/pointer-drag"

/** Around the drawing, so that the frame does not clip focus rings. */
const framePadding = 4

type Props = {
  challenge: FullChallenge
  /** Stands where the heading would. */
  viewChoice: ReactNode
  /** Goes to the end of the header. */
  newFinding: ReactNode
}

/** What led to what: from the challenge over the findings to the flags. */
export function FindingMap({ challenge, viewChoice, newFinding }: Props) {
  const text = useText()
  const headingId = useId()
  const [showsClosed, showClosed] = useClosedOnMap()
  const [choice, setChoice] = useState<MapChoice>()
  const [area, width] = useWidth()
  const frame = useRef<HTMLDivElement>(null)
  const keepNode = useKeptNode(frame)
  const now = useNow()
  const { connection, attachments, findings, flags } = challenge

  const nodes = useMemo(
    () =>
      findingGraph({ connection, attachments, findings, flags }, showsClosed),
    [connection, attachments, findings, flags, showsClosed]
  )
  const runningIds = activeClaims(challenge.claims, now)
    .map(({ id }) => id)
    .join()
  // The layout stays until a claim starts or ends, not at each tick of the clock.
  const claims = useMemo(() => {
    const running = new Set(runningIds.split(","))
    return claimsByFinding(
      challenge.claims.filter(({ id }) => running.has(String(id)))
    )
  }, [challenge.claims, runningIds])
  const room = width - 2 * framePadding
  const next = useMemo(() => {
    const drawn = drawingAt(choice, nodes, claims, room)
    return { ...drawn, view: `${choice} ${showsClosed} ${room}` }
  }, [choice, nodes, claims, room, showsClosed])
  const closedCount = withStatus(findings, "closed").length
  const isEmpty = !next.nodes.some(({ kind }) => kind !== "challenge")

  function choose(chosen: MapChoice, at?: Position) {
    keepNode(at)
    setChoice(chosen)
  }

  function step(by: 1 | -1, at: Position) {
    const level = levelBeside(next.level, by)
    if (level) choose(level, at)
  }

  return (
    <section
      ref={area}
      aria-labelledby={headingId}
      className="flex min-w-0 flex-col gap-2"
    >
      <h2 id={headingId} className="sr-only">
        {text.findingMap.name}
      </h2>
      <FindingViewHeader viewChoice={viewChoice} newFinding={newFinding}>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {(closedCount > 0 || showsClosed) && (
            // The button would fill the row of a phone.
            <div>
              <FilterToggle
                label={text.findingStatuses.closed}
                count={closedCount}
                active={showsClosed}
                onChange={showClosed}
              />
            </div>
          )}
          {!isEmpty && (
            <MapZoom
              level={next.level}
              isFitted={isFit(choice, next, room)}
              onChoose={choose}
            />
          )}
        </div>
      </FindingViewHeader>
      {isEmpty ? (
        <p className="text-muted-foreground">
          {findings.length === 0 ? text.noFindings : text.allFindingsClosed}
        </p>
      ) : (
        // A drawing needs the width, which the first render does not have.
        width > 0 && <MapFrame ref={frame} drawing={next} onPinch={step} />
      )}
    </section>
  )
}

function claimsByFinding(claims: Claim[]) {
  const byFinding = new Map<number, Claim[]>()
  for (const claim of claims) {
    if (claim.finding === null) continue
    const list = byFinding.get(claim.finding)
    if (list) list.push(claim)
    else byFinding.set(claim.finding, [claim])
  }
  return byFinding
}
