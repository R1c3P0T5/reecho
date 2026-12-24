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
  moveChallenge,
  RequestError,
  releaseClaim,
  renewClaim,
} from "@/api"
import { useLoaded } from "@/hooks/use-loaded"

const isOutdated = (error: unknown) =>
  error instanceof RequestError &&
  ["not_found", "state_changed", "challenge_finished", "claim_ended"].includes(
    error.code ?? ""
  )

const withClaim = (challenge: Challenge, claim: Claim): Challenge => ({
  ...challenge,
  claims: [...challenge.claims.filter(({ id }) => id !== claim.id), claim],
})

/** The server starts an open challenge that somebody works on. */
function withStartedWork(challenge: Challenge, claim: Claim): Challenge {
  const claimed = withClaim(challenge, claim)
  return challenge.state === "open"
    ? {
        ...claimed,
        state: "doing",
        state_since: claim.started_at,
        state_note: "",
      }
    : claimed
}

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
      state_since: new Date().toISOString(),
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
