import { useEffect, useRef } from "react"

import { useStableCallback } from "@/hooks/use-stable-callback"
import { lastSeqOf, onAnyTeamEvent, onTeamEvent } from "@/team-events"
import type { TeamEvent, TeamEventType } from "@/team-streams"

const minRefetchIntervalMs = 2_000

/** After a refetch that was rejected. */
const retryMs = 10_000

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

type HasSeen = (seq: number) => boolean

const seenNothing = () => false

/** Merges the requests that come while a refetch runs or shortly after it. */
function throttleRefetch(refetch: () => Promise<void>, hasSeen: HasSeen) {
  let busy = false
  let stopped = false
  /** The newest event that asked for a refetch, and 0 for none. */
  let pendingSeq = 0

  /** Refetches in any case when `seq` is unset. */
  function request(seq = Number.POSITIVE_INFINITY) {
    pendingSeq = Math.max(pendingSeq, seq)
    run()
  }

  async function run() {
    if (stopped || busy || pendingSeq === 0 || hasSeen(pendingSeq)) return
    busy = true
    const seq = pendingSeq
    pendingSeq = 0
    try {
      await Promise.all([refetch(), wait(minRefetchIntervalMs)])
    } catch {
      await wait(retryMs)
      pendingSeq = Math.max(pendingSeq, seq)
    }
    busy = false
    run()
  }

  return {
    request,
    stop: () => {
      stopped = true
    },
  }
}

/** Tells the listener also of an event that came while the page loaded its data. */
function followTeam(teamId: string, listener: (event: TeamEvent) => void) {
  const unsubscribe = onTeamEvent(teamId, listener)
  const seq = lastSeqOf(teamId)
  if (seq) listener({ type: "reset", seq })
  return unsubscribe
}

type Subscribe = (listener: (event: TeamEvent) => void) => () => void

function refetchOn(
  types: readonly TeamEventType[],
  refetch: () => Promise<void>,
  hasSeen: HasSeen,
  subscribe: Subscribe,
  challengeId?: string
) {
  const { request, stop } = throttleRefetch(refetch, hasSeen)
  const unsubscribe = subscribe(({ type, seq, challenge }) => {
    const isOtherChallenge =
      challengeId && challenge && challenge !== challengeId
    const isAny = type === "reset" || type === "opened"
    if (isAny || (types.includes(type) && !isOtherChallenge)) request(seq)
  })
  return () => {
    unsubscribe()
    stop()
  }
}

/**
 * `types` and `refetch` must be the same on every render.
 * `hasSeen` tells whether the data on the page already covers an event.
 * Without it, the data must be requested when the component mounts.
 * With `challengeId`, the events of other challenges do not count.
 */
export function useTeamEvents(
  teamId: string,
  types: readonly TeamEventType[],
  refetch: () => Promise<void>,
  hasSeen?: HasSeen,
  challengeId?: string
) {
  const knowsPosition = hasSeen !== undefined
  const hasSeenNow = useStableCallback(hasSeen ?? seenNothing)
  useEffect(
    () =>
      refetchOn(
        types,
        refetch,
        hasSeenNow,
        (listener) =>
          knowsPosition
            ? followTeam(teamId, listener)
            : onTeamEvent(teamId, listener),
        challengeId
      ),
    [teamId, types, refetch, knowsPosition, hasSeenNow, challengeId]
  )
}

/** Calls `refetch` with the team of the event. `types` and `refetch` must be the same on every render. */
export function useEventsPerTeam(
  teamIds: string[],
  types: readonly TeamEventType[],
  refetch: (teamId: string) => Promise<void>
) {
  const stops = useRef(new Map<string, () => void>())

  // Leaves the other teams alone, whose refetch may still be pending.
  useEffect(() => {
    for (const [teamId, stop] of stops.current) {
      if (teamIds.includes(teamId)) continue
      stop()
      stops.current.delete(teamId)
    }
    for (const teamId of teamIds) {
      if (stops.current.has(teamId)) continue
      const stop = refetchOn(
        types,
        () => refetch(teamId),
        seenNothing,
        (listener) => onTeamEvent(teamId, listener)
      )
      stops.current.set(teamId, stop)
    }
  }, [teamIds, types, refetch])

  useEffect(
    () => () => {
      for (const stop of stops.current.values()) stop()
      stops.current.clear()
    },
    []
  )
}

/** Covers the teams that a component on the page follows with `useTeamEvents`. */
export function useAnyTeamEvents(
  types: readonly TeamEventType[],
  refetch: () => Promise<void>
) {
  useEffect(
    () => refetchOn(types, refetch, seenNothing, onAnyTeamEvent),
    [types, refetch]
  )
}
