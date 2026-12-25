import { storeChoice } from "@/stored-choice"

/** Enough for the challenges of many competitions, without filling the storage. */
const maxKept = 2_000

const listeners = new Set<() => void>()

const notify = () => {
  for (const listener of listeners) listener()
}

export function subscribeToKept(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Values by ID that the browser keeps for each user, the newest IDs where there are too many. */
export function keptPerUser<Value>(
  prefix: string,
  isValue: (value: unknown) => value is Value
) {
  function stored(userId: string): Record<string, Value> {
    try {
      const all = JSON.parse(localStorage.getItem(prefix + userId) ?? "")
      return Object.fromEntries(
        Object.entries(all).flatMap(([id, value]) =>
          isValue(value) ? [[id, value]] : []
        )
      )
    } catch {
      // Nothing is stored, it is damaged, or the browser blocks storage.
      return {}
    }
  }

  /** Also holds what the storage did not take. */
  let held: { userId: string; values: Record<string, Value> } | undefined

  function of(userId: string) {
    if (held?.userId !== userId) held = { userId, values: stored(userId) }
    return held.values
  }

  // Another tab changed them.
  addEventListener("storage", ({ key }) => {
    if (key !== null && !key.startsWith(prefix)) return
    held = undefined
    notify()
  })

  return {
    of,
    keep(userId: string, changes: [string, Value][]) {
      if (changes.length === 0) return
      const all = { ...of(userId), ...Object.fromEntries(changes) }
      const values = Object.fromEntries(Object.entries(all).slice(-maxKept))
      held = { userId, values }
      storeChoice(prefix + userId, JSON.stringify(values))
      notify()
    },
  }
}
