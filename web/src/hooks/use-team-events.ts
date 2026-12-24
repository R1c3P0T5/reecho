import { useEffect } from "react"

import { useStableCallback } from "@/hooks/use-stable-callback"
import { onAnyTeamEvent, onTeamEvent } from "@/team-events"
import type { TeamEvent, TeamEventType } from "@/team-streams"

const minRefetchIntervalMs = 2_000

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
    pendingSeq = 0
    await Promise.all([refetch(), wait(minRefetchIntervalMs)])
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

type Subscribe = (listener: (event: TeamEvent) => void) => () => void

function refetchOn(
  types: readonly TeamEventType[],
  refetch: () => Promise<void>,
  hasSeen: HasSeen,
  subscribe: Subscribe
) {
  const { request, stop } = throttleRefetch(refetch, hasSeen)
  const unsubscribe = subscribe(({ type, seq }) => {
    const isAny = type === "reset" || type === "opened"
    if (isAny || types.includes(type)) request(seq)
  })
  return () => {
    unsubscribe()
    stop()
  }
}

/**
 * `types` and `refetch` must be the same on every render.
 * `hasSeen` tells whether the data on the page already covers an event.
 */
export function useTeamEvents(
  teamId: string,
  types: readonly TeamEventType[],
  refetch: () => Promise<void>,
  hasSeen: HasSeen = seenNothing
) {
  const hasSeenNow = useStableCallback(hasSeen)
  useEffect(
    () =>
      refetchOn(types, refetch, hasSeenNow, (listener) =>
        onTeamEvent(teamId, listener)
      ),
    [teamId, types, refetch, hasSeenNow]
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
