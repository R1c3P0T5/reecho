import { useState } from "react"

import {
  type Challenge,
  type ChallengeState,
  getBoard,
  moveChallenge,
  RequestError,
} from "@/api"
import { useLoaded } from "@/hooks/use-loaded"

const isOutdated = (error: unknown) =>
  error instanceof RequestError &&
  (error.code === "state_changed" || error.code === "not_found")

export function useBoard(competitionId: string) {
  const { loaded, refresh, retry, change } = useLoaded(getBoard, competitionId)
  /** Challenges as they will be once the server confirms their move. */
  const [moving, setMoving] = useState<readonly Challenge[]>([])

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

  return { loaded, challenges, retry, move }
}

export type BoardControl = ReturnType<typeof useBoard>
