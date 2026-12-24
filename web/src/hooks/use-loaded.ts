import { useCallback, useEffect, useRef, useState } from "react"

import type { RequestError } from "@/api"

export type Loaded<Value> =
  | { state: "loading" }
  | { state: "failed"; failure: RequestError }
  | { state: "loaded"; value: Value }

async function settle<Value>(request: Promise<Value>): Promise<Loaded<Value>> {
  try {
    return { state: "loaded", value: await request }
  } catch (error) {
    return { state: "failed", failure: error as RequestError }
  }
}

/** `load` must be the same function on every render. */
export function useLoaded<Argument, Value>(
  load: (argument: Argument) => Promise<Value>,
  argument: Argument
) {
  const [loaded, setLoaded] = useState<Loaded<Value>>({ state: "loading" })
  const latest = useRef(0)

  /** Keeps the old value on the page until the new one arrives. */
  const reload = useCallback(async () => {
    const request = ++latest.current
    const next = await settle(load(argument))
    if (request === latest.current) setLoaded(next)
  }, [load, argument])

  /** Reloads after a change by someone else. A failure keeps the old value. */
  const refresh = useCallback(async () => {
    const request = ++latest.current
    const next = await settle(load(argument))
    if (request !== latest.current) return
    setLoaded((current) =>
      next.state === "failed" && current.state === "loaded" ? current : next
    )
  }, [load, argument])

  const retry = useCallback(() => {
    setLoaded({ state: "loading" })
    reload()
  }, [reload])

  useEffect(retry, [retry])

  return { loaded, reload, refresh, retry }
}
