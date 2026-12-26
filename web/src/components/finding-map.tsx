import { type ReactNode, useId, useMemo } from "react"

import type { Claim, FullChallenge } from "@/api"
import { activeClaims } from "@/claims"
import { FilterToggle } from "@/components/filter-toggle"
import { FindingViewHeader } from "@/components/finding-view-header"
import { MapFrame } from "@/components/map-frame"
import { findingGraph, focusOf } from "@/finding-graph"
import { withStatus } from "@/findings"
import { useClosedOnMap } from "@/hooks/use-closed-on-map"
import { useNow } from "@/hooks/use-now"
import { useText } from "@/i18n/language"
import { placeMap } from "@/map-drawing"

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
  const drawing = useMemo(
    () => ({
      nodes,
      claims,
      layout: placeMap(nodes, claims),
      focus: focusOf(nodes),
      view: String(showsClosed),
    }),
    [nodes, claims, showsClosed]
  )
  const closedCount = withStatus(findings, "closed").length
  const isEmpty = !nodes.some(({ kind }) => kind !== "challenge")

  return (
    <section
      aria-labelledby={headingId}
      className="flex min-w-0 flex-col gap-2"
    >
      <h2 id={headingId} className="sr-only">
        {text.findingMap.name}
      </h2>
      <FindingViewHeader viewChoice={viewChoice} newFinding={newFinding}>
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
      </FindingViewHeader>
      {isEmpty ? (
        <p className="text-muted-foreground">
          {findings.length === 0 ? text.noFindings : text.allFindingsClosed}
        </p>
      ) : (
        <MapFrame
          key={challenge.id}
          challengeId={challenge.id}
          drawing={drawing}
        />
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
