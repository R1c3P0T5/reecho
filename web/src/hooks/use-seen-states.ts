import { useEffect, useSyncExternalStore } from "react"

import type { Challenge } from "@/api"
import { useViewer } from "@/hooks/use-viewer"
import { subscribeToKept } from "@/kept-per-user"
import { hasUnseenState, markStateSeen, noteStates } from "@/seen-states"

export function useNotedStates(challenges: Challenge[] | undefined) {
  const { id } = useViewer()
  useEffect(() => {
    if (challenges) noteStates(id, challenges)
  }, [id, challenges])
}

/** Counts the state as seen while the page is in view. */
export function useStateSeen(challenge: Challenge) {
  const { id } = useViewer()
  useEffect(() => {
    const mark = () => {
      if (document.visibilityState === "visible") markStateSeen(id, challenge)
    }
    mark()
    document.addEventListener("visibilitychange", mark)
    return () => document.removeEventListener("visibilitychange", mark)
  }, [id, challenge])
}

export function useHasUnseenState(challengeId: string) {
  const { id } = useViewer()
  return useSyncExternalStore(subscribeToKept, () =>
    hasUnseenState(id, challengeId)
  )
}
