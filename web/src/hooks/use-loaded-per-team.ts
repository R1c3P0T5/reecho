import { useCallback, useEffect, useRef, useState } from "react"

import { isGone } from "@/api"
import { usePageAnswers } from "@/hooks/use-page-answers"
import { useEventsPerTeam } from "@/hooks/use-team-events"
import { type Loaded, settle } from "@/loaded"
import type { TeamEventType } from "@/team-streams"

const loading = { state: "loading" } as const

/**
 * Loads a value for each team, so that the failure of one leaves the others.
 * A failed refresh keeps the old value. `load` and `events` must be the same on every render.
 */
export function useLoadedPerTeam<Value>(
  load: (teamId: string) => Promise<Value>,
  teamIds: string[],
  events: readonly TeamEventType[]
) {
  const page = usePageAnswers()
  const [byTeam, setByTeam] = useState<Record<string, Loaded<Value>>>(() =>
    Object.fromEntries(
      teamIds.flatMap((id) => {
        const first = page.find(load, id)
        return first ? [[id, first]] : []
      })
    )
  )
  /** The number of the newest request of each team. */
  const requests = useRef(new Map<string, number>())

  const request = useCallback(
    async (teamId: string) => {
      const own = (requests.current.get(teamId) ?? 0) + 1
      requests.current.set(teamId, own)
      const next = await settle(load(teamId))
      if (requests.current.get(teamId) !== own) return
      setByTeam((all) => {
        const isKept =
          next.state === "failed" &&
          !isGone(next.failure) &&
          all[teamId]?.state === "loaded"
        return isKept ? all : { ...all, [teamId]: next }
      })
    },
    [load]
  )
  useEventsPerTeam(teamIds, events, request)

  // Asks for the teams that the page was not opened with.
  const asked = useRef(new Set<string>())
  useEffect(() => {
    for (const id of teamIds) {
      if (asked.current.has(id)) continue
      asked.current.add(id)
      if (!page.find(load, id) || page.isOutdated()) request(id)
    }
  }, [teamIds, load, page, request])

  const retry = useCallback(
    (teamId: string) => {
      setByTeam((all) => ({ ...all, [teamId]: loading }))
      request(teamId)
    },
    [request]
  )

  return {
    loadedOf: (teamId: string): Loaded<Value> => byTeam[teamId] ?? loading,
    retry,
  }
}
