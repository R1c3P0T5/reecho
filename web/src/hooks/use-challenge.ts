import { useState } from "react"

import { getBoard, getChallenge, isGone } from "@/api"
import { type Loaded, useLoaded } from "@/hooks/use-loaded"

/** The board tells the competition and the other challenges. */
async function loadWithBoard(id: string) {
  const { cursor, ...challenge } = await getChallenge(id)
  const board = await getBoard(challenge.competition)
  // The board can cover events that the challenge does not.
  return { ...board, challenge, cursor }
}

type Content = Awaited<ReturnType<typeof loadWithBoard>>

export function useChallenge(id: string) {
  const { loaded, retry, refresh, refreshFailure } = useLoaded(
    loadWithBoard,
    id
  )
  const [lastLoaded, setLastLoaded] = useState<
    Loaded<Content> & { state: "loaded" }
  >()
  if (loaded.state === "loaded" && loaded !== lastLoaded) setLastLoaded(loaded)

  // Someone may be reading or editing it, so it stays on the page.
  const isDeleted =
    loaded.state === "failed" &&
    isGone(loaded.failure) &&
    lastLoaded?.value.challenge.id === id

  return {
    loaded: isDeleted ? lastLoaded : loaded,
    isDeleted,
    retry,
    refresh,
    refreshFailure: isDeleted ? undefined : refreshFailure,
  }
}

export type ChallengeControl = ReturnType<typeof useChallenge>
