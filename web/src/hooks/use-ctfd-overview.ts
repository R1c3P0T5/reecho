import { useEffect } from "react"

import { getCTFdOverview } from "@/api"
import { changesBoard } from "@/board-events"
import { useLoaded } from "@/hooks/use-loaded"
import { useMatchingTeamEvents } from "@/hooks/use-team-events"

const pollMs = 10_000

export function useCTFdOverview(competitionId: string, teamId: string) {
  const control = useLoaded(getCTFdOverview, competitionId)
  const { loaded, refresh } = control
  const isConnected =
    loaded.state === "loaded" && Boolean(loaded.value.connection)
  useMatchingTeamEvents(
    teamId,
    (event) => changesBoard(event, competitionId),
    refresh
  )

  // No event tells that a sync has ended.
  useEffect(() => {
    if (!isConnected) return
    let timer: ReturnType<typeof setTimeout>
    let isStopped = false
    // The next poll waits for this one, so that slow answers do not discard each other.
    function schedule() {
      timer = setTimeout(async () => {
        if (!document.hidden) await refresh()
        if (!isStopped) schedule()
      }, pollMs)
    }
    schedule()
    return () => {
      isStopped = true
      clearTimeout(timer)
    }
  }, [isConnected, refresh])

  return control
}
