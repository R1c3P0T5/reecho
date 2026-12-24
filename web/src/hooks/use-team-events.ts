import { useEffect } from "react"

import { onAnyTeamEvent, onTeamEvent } from "@/team-events"
import type { TeamEventType } from "@/team-streams"

const minRefetchIntervalMs = 2_000

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** Merges the requests that come while a refetch runs or shortly after it. */
function throttleRefetch(refetch: () => Promise<void>) {
  let busy = false
  let refetchPending = false
  let stopped = false

  async function request() {
    if (stopped) return
    refetchPending = true
    if (busy) return
    busy = true
    refetchPending = false
    await Promise.all([refetch(), wait(minRefetchIntervalMs)])
    busy = false
    if (refetchPending) request()
  }

  return {
    request,
    stop: () => {
      stopped = true
    },
  }
}

type Subscribe = (listener: (type: TeamEventType) => void) => () => void

function refetchOn(
  types: readonly TeamEventType[],
  refetch: () => Promise<void>,
  subscribe: Subscribe
) {
  const { request, stop } = throttleRefetch(refetch)
  const unsubscribe = subscribe((type) => {
    if (type === "reset" || types.includes(type)) request()
  })
  return () => {
    unsubscribe()
    stop()
  }
}

/** `types` and `refetch` must be the same on every render. */
export function useTeamEvents(
  teamId: string,
  types: readonly TeamEventType[],
  refetch: () => Promise<void>
) {
  useEffect(
    () =>
      refetchOn(types, refetch, (listener) => onTeamEvent(teamId, listener)),
    [teamId, types, refetch]
  )
}

/** Covers the teams that a component on the page follows with `useTeamEvents`. */
export function useAnyTeamEvents(
  types: readonly TeamEventType[],
  refetch: () => Promise<void>
) {
  useEffect(() => refetchOn(types, refetch, onAnyTeamEvent), [types, refetch])
}
