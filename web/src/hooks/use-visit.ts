import { useEffect, useRef, useState } from "react"

import { useStableCallback } from "@/hooks/use-stable-callback"
import { useViewer } from "@/hooks/use-viewer"
import { lastEventBefore, recordVisit } from "@/last-visit"

const recordIntervalMs = 10_000

// A scroll event can also come from the page itself.
const activityEvents = [
  "pointerdown",
  "pointermove",
  "wheel",
  "touchmove",
  "keydown",
] as const

/** Records a visit while the page is visible and in use. Gives the last event of the visit before. */
export function useVisit(competitionId: string, seen: number) {
  const { id: userId } = useViewer()
  const [since, setSince] = useState(() =>
    lastEventBefore(userId, competitionId, Date.now())
  )
  const recorded = useRef({ seen, at: 0 })

  const record = useStableCallback(() => {
    const now = Date.now()
    const { at, seen: recordedSeen } = recorded.current
    if (document.visibilityState !== "visible") return
    if (seen === recordedSeen && now - at < recordIntervalMs) return
    recorded.current = { seen, at: now }
    setSince(recordVisit(userId, competitionId, seen, now))
  })

  useEffect(() => {
    record()
    document.addEventListener("visibilitychange", record)
    for (const type of activityEvents) {
      addEventListener(type, record, { capture: true, passive: true })
    }
    return () => {
      document.removeEventListener("visibilitychange", record)
      for (const type of activityEvents) {
        removeEventListener(type, record, { capture: true })
      }
    }
  }, [record])

  return since
}
