import { useState } from "react"

import {
  assignChallenge,
  type Challenge,
  type ChallengeDetails,
  type ChallengeState,
  editChallenge,
  type FullChallenge,
  getBoard,
  getChallenge,
  isGone,
  isOutdated,
  moveChallenge,
  unassignChallenge,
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

  const edit = (version: number, changes: Partial<ChallengeDetails>) =>
    show(editChallenge(id, version, changes))

  const move = (challenge: Challenge, to: ChallengeState, note = "") =>
    show(moveChallenge(id, { from: challenge.state, to, note }))

  const assign = (userId: string) =>
    show(assignChallenge(id, userId).then(() => getChallenge(id)))

  const unassign = (userId: string) =>
    show(unassignChallenge(id, userId).then(() => getChallenge(id)))

  const hasSeen = (seq: number) =>
    loaded.state === "loaded" && loaded.value.cursor >= seq

  const shown = isDeleted ? lastLoaded : loaded
  const challenges = shown.state === "loaded" ? shown.value.challenges : []
  return {
    loaded: shown,
    otherChallenges: challenges.filter((challenge) => challenge.id !== id),
    isDeleted,
    retry,
    refresh,
    refreshFailure: isDeleted ? undefined : refreshFailure,
    hasSeen,
    edit,
    move,
    assign,
    unassign,
  }
}

export type ChallengeControl = ReturnType<typeof useChallenge>
