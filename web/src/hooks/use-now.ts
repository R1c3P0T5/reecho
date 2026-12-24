import { useSyncExternalStore } from "react"

import { onClockAdjusted, serverNow } from "@/server-clock"

const refreshIntervalMs = 15_000

const listeners = new Set<() => void>()
let timer: ReturnType<typeof setInterval> | undefined
let now = serverNow()

function tick() {
  now = serverNow()
  for (const listener of listeners) listener()
}

onClockAdjusted(tick)

function subscribe(listener: () => void) {
  if (listeners.size === 0) {
    now = serverNow()
    timer = setInterval(tick, refreshIntervalMs)
  }
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) clearInterval(timer)
  }
}

/** One clock for all callers, so that they change together. */
export function useNow() {
  return useSyncExternalStore(subscribe, () => now)
}
