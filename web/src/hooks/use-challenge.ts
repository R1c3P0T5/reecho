import { useState } from "react"

import {
  type Challenge,
  type ChallengeState,
  type FullChallenge,
  getBoard,
  getChallenge,
  isGone,
  isOutdated,
  moveChallenge,
} from "@/api"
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
  const { loaded, retry, change, refresh, refreshFailure } = useLoaded(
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

  async function show(request: Promise<FullChallenge>) {
    try {
      await change(request, (content, challenge) => ({
        ...content,
        challenge,
      }))
    } catch (error) {
      if (isOutdated(error)) await refresh()
      throw error
    }
  }

  const move = (challenge: Challenge, to: ChallengeState, note = "") =>
    show(moveChallenge(id, { from: challenge.state, to, note }))

  return {
    loaded: isDeleted ? lastLoaded : loaded,
    isDeleted,
    retry,
    refresh,
    refreshFailure: isDeleted ? undefined : refreshFailure,
    move,
  }
}

export type ChallengeControl = ReturnType<typeof useChallenge>
