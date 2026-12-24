import { useCallback, useEffect, useMemo, useState } from "react"

import { isGone, type RequestError } from "@/api"

export type Loaded<Value> =
  | { state: "loading" }
  | { state: "failed"; failure: RequestError }
  | { state: "loaded"; value: Value }

/** Whether the value covers an event of the team. */
export const covers = (loaded: Loaded<{ cursor: number }>, seq: number) =>
  loaded.state === "loaded" && loaded.value.cursor >= seq

async function settle<Value>(request: Promise<Value>): Promise<Loaded<Value>> {
  try {
    return { state: "loaded", value: await request }
  } catch (error) {
    return { state: "failed", failure: error as RequestError }
  }
}

/** What a page has asked for one argument. Late answers for an earlier argument do not count. */
function newSource<Value>(load: () => Promise<Value>) {
  return {
    load,
    isCurrent: false,
    requests: 0,
    changes: 0,
    /** Counts what the page has taken from the server. */
    answers: 0,
    /** The newest request. It resolves once the page shows an answer or has another argument. */
    newest: Promise.resolve(),
  }
}

/** `load` must be the same function on every render. */
export function useLoaded<Argument, Value>(
  load: (argument: Argument) => Promise<Value>,
  argument: Argument
) {
  const [loaded, setLoaded] = useState<Loaded<Value>>({ state: "loading" })
  const [refreshFailure, setRefreshFailure] = useState<RequestError>()
  const source = useMemo(
    () => newSource(() => load(argument)),
    [load, argument]
  )

  /** Resolves once the page shows its answer or a later one, or has another argument. Asks again after a change(), which the answer can lack. */
  const request = useCallback(
    (show: (next: Loaded<Value>) => void) => {
      async function run() {
        if (!source.isCurrent) return
        const own = ++source.requests
        const isNewest = () => source.isCurrent && own === source.requests
        let next: Loaded<Value>
        let seenChanges: number
        do {
          seenChanges = source.changes
          next = await settle(source.load())
        } while (isNewest() && seenChanges !== source.changes)
        if (!source.isCurrent) return
        if (!isNewest()) return source.newest
        if (next.state === "loaded") source.answers++
        show(next)
      }
      source.newest = run()
      return source.newest
    },
    [source]
  )

  /** Keeps the old value on the page until the new one arrives. */
  const reload = useCallback(
    () =>
      request((next) => {
        setRefreshFailure(undefined)
        setLoaded(next)
      }),
    [request]
  )

  /** Reloads after a change by someone else. A failure keeps the old value, unless the object is gone. */
  const refresh = useCallback(
    () =>
      request((next) => {
        const failure = next.state === "failed" ? next.failure : undefined
        setRefreshFailure(failure)
        setLoaded((current) =>
          failure && !isGone(failure) && current.state === "loaded"
            ? current
            : next
        )
      }),
    [request]
  )

  /** Shows the answer of a change. It can be older than one that came in meanwhile, so that the page asks again. */
  const change = useCallback(
    async <Answer>(
      request: Promise<Answer>,
      apply: (value: Value, answer: Answer) => Value
    ) => {
      const seenAnswers = source.answers
      const answer = await request
      if (!source.isCurrent) return answer
      if (seenAnswers !== source.answers) {
        await refresh()
        return answer
      }
      source.answers++
      source.changes++
      setLoaded((current) =>
        current.state === "loaded"
          ? { state: "loaded", value: apply(current.value, answer) }
          : current
      )
      return answer
    },
    [source, refresh]
  )

  const retry = useCallback(() => {
    setLoaded({ state: "loading" })
    reload()
  }, [reload])

  useEffect(() => {
    source.isCurrent = true
    retry()
    return () => {
      source.isCurrent = false
    }
  }, [source, retry])

  return { loaded, refreshFailure, reload, refresh, retry, change }
}
