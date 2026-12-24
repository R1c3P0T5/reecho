import { useState } from "react"

import {
  type Challenge,
  type ChallengeDetails,
  type ChallengeState,
  createChallenge,
  getBoard,
  isGone,
  moveChallenge,
  RequestError,
} from "@/api"
import { useLoaded } from "@/hooks/use-loaded"

const isOutdated = (error: unknown) =>
  isGone(error) ||
  (error instanceof RequestError && error.code === "state_changed")

export function useBoard(competitionId: string) {
  const { loaded, refreshFailure, refresh, retry, change } = useLoaded(
    getBoard,
    competitionId
  )
  /** Challenges as they will be once the server confirms their move. */
  const [moving, setMoving] = useState<readonly Challenge[]>([])

  async function create(details: ChallengeDetails) {
    return change(
      createChallenge(competitionId, details),
      (board, created) => ({
        ...board,
        challenges: [...board.challenges, created],
      })
    )
  }

  async function move(challenge: Challenge, to: ChallengeState, note = "") {
    const { id, state: from } = challenge
    const expected = {
      ...challenge,
      state: to,
      state_note: note,
      state_since: new Date().toISOString(),
    }
    setMoving((all) => [...all, expected])
    try {
      await change(moveChallenge(id, { from, to, note }), (board, moved) => ({
        ...board,
        challenges: board.challenges.map((each) =>
          each.id === id ? moved : each
        ),
      }))
    } catch (error) {
      if (isOutdated(error)) await refresh()
      throw error
    } finally {
      setMoving((all) => all.filter((each) => each !== expected))
    }
  }

  const answered = loaded.state === "loaded" ? loaded.value.challenges : []
  const challenges = answered.map(
    (challenge) => moving.findLast(({ id }) => id === challenge.id) ?? challenge
  )

  const hasSeen = (seq: number) =>
    loaded.state === "loaded" && loaded.value.cursor >= seq

  return {
    loaded,
    challenges,
    retry,
    refresh,
    refreshFailure,
    hasSeen,
    create,
    move,
  }
}

export type BoardControl = ReturnType<typeof useBoard>
