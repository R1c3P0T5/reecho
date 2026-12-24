import { useState } from "react"

import {
  type BoardChallenge,
  type Challenge,
  type ChallengeDetails,
  type ChallengeState,
  type Claim,
  createChallenge,
  getBoard,
  isOutdated,
  moveChallenge,
} from "@/api"
import { claimChanges } from "@/claims"
import { forBoard } from "@/findings"
import { covers, useLoaded } from "@/hooks/use-loaded"
import { serverNow } from "@/server-clock"

export function useBoard(competitionId: string) {
  const { loaded, refreshFailure, refresh, retry, change } = useLoaded(
    getBoard,
    competitionId
  )
  /** Challenges as they will be once the server confirms their move. */
  const [moving, setMoving] = useState<readonly BoardChallenge[]>([])

  async function changeChallenge<Answer>(
    id: string,
    request: Promise<Answer>,
    apply: (challenge: BoardChallenge, answer: Answer) => BoardChallenge
  ) {
    try {
      await change(request, (board, answer) => ({
        ...board,
        challenges: board.challenges.map((each) =>
          each.id === id ? apply(each, answer) : each
        ),
      }))
    } catch (error) {
      if (isOutdated(error)) await refresh()
      throw error
    }
  }

  async function create(details: ChallengeDetails) {
    return change(
      createChallenge(competitionId, details).then(forBoard),
      (board, created) => ({
        ...board,
        challenges: [...board.challenges, created],
      })
    )
  }

  async function move(
    challenge: BoardChallenge,
    to: ChallengeState,
    note = ""
  ) {
    const { id, state: from } = challenge
    const expected = {
      ...challenge,
      state: to,
      state_note: note,
      state_since: new Date(serverNow()).toISOString(),
    }
    setMoving((all) => [...all, expected])
    try {
      await changeChallenge(
        id,
        moveChallenge(id, { from, to, note }),
        (_, moved) => forBoard(moved)
      )
    } finally {
      setMoving((all) => all.filter((each) => each !== expected))
    }
  }

  const changeClaim = (
    request: Promise<Claim>,
    apply: (challenge: BoardChallenge, claim: Claim) => BoardChallenge,
    { id }: Challenge
  ) => changeChallenge(id, request, apply)

  const answered = loaded.state === "loaded" ? loaded.value.challenges : []
  const challenges = answered.map(
    (challenge) => moving.findLast(({ id }) => id === challenge.id) ?? challenge
  )

  return {
    loaded,
    challenges,
    retry,
    refresh,
    refreshFailure,
    hasSeen: (seq: number) => covers(loaded, seq),
    create,
    move,
    ...claimChanges(changeClaim),
  }
}

export type BoardControl = ReturnType<typeof useBoard>
