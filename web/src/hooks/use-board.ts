import { useState } from "react"

import {
  type Challenge,
  type ChallengeDetails,
  type ChallengeState,
  type Claim,
  type ClaimDetails,
  claimWork,
  createChallenge,
  getBoard,
  isOutdated,
  moveChallenge,
  releaseClaim,
  renewClaim,
} from "@/api"
import { withClaim, withStartedWork } from "@/claims"
import { useLoaded } from "@/hooks/use-loaded"
import { serverNow } from "@/server-clock"

export function useBoard(competitionId: string) {
  const { loaded, refreshFailure, refresh, retry, change } = useLoaded(
    getBoard,
    competitionId
  )
  /** Challenges as they will be once the server confirms their move. */
  const [moving, setMoving] = useState<readonly Challenge[]>([])

  async function changeChallenge<Answer>(
    id: string,
    request: Promise<Answer>,
    apply: (challenge: Challenge, answer: Answer) => Challenge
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
      state_since: new Date(serverNow()).toISOString(),
    }
    setMoving((all) => [...all, expected])
    try {
      await changeChallenge(
        id,
        moveChallenge(id, { from, to, note }),
        (_, moved) => moved
      )
    } finally {
      setMoving((all) => all.filter((each) => each !== expected))
    }
  }

  const changeClaim = (
    { id }: Challenge,
    request: Promise<Claim>,
    apply = withClaim
  ) => changeChallenge(id, request, apply)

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
    claim: (challenge: Challenge, work: ClaimDetails) =>
      changeClaim(challenge, claimWork(challenge.id, work), withStartedWork),
    renew: (challenge: Challenge, { id }: Claim) =>
      changeClaim(challenge, renewClaim(id)),
    release: (challenge: Challenge, { id }: Claim) =>
      changeClaim(challenge, releaseClaim(id)),
  }
}

export type BoardControl = ReturnType<typeof useBoard>
