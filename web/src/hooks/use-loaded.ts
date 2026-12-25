import { useCallback, useEffect, useState } from "react"

import { isGone, type RequestError } from "@/api"
import { usePageAnswers } from "@/hooks/use-page-answers"
import { type Loaded, settle } from "@/loaded"
import type { PageAnswers } from "@/page-answers"

/** Whether the value covers an event of the team. */
export const covers = (loaded: Loaded<{ cursor: number }>, seq: number) =>
  loaded.state === "loaded" && loaded.value.cursor >= seq

const loading = { state: "loading" } as const

/** What a page has asked for one argument. Late answers for an earlier argument do not count. */
function newSource<Argument, Value>(
  load: (argument: Argument) => Promise<Value>,
  argument: Argument,
  page: PageAnswers
) {
  return {
    load,
    argument,
    page,
    /** What the page was opened with. */
    first: page.find(load, argument),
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
  const page = usePageAnswers()
  const [source, setSource] = useState(() => newSource(load, argument, page))
  const [loaded, setLoaded] = useState(source.first ?? loading)
  const [refreshFailure, setRefreshFailure] = useState<RequestError>()
  // At once, so that the value of one argument never shows for another.
  if (source.load !== load || source.argument !== argument) {
    const next = newSource(load, argument, page)
    setSource(next)
    setLoaded(next.first ?? loading)
    setRefreshFailure(undefined)
  }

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
          next = await settle(source.load(source.argument))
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
    setLoaded(loading)
    reload()
  }, [reload])

  useEffect(() => {
    source.isCurrent = true
    if (!source.first) retry()
    else if (source.page.isOutdated()) refresh()
    return () => {
      source.isCurrent = false
    }
  }, [source, retry, refresh])

  return { loaded, refreshFailure, reload, refresh, retry, change }
}
