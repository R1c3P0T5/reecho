import { useState } from "react"

import {
  type BoardChallenge,
  type Challenge,
  type ChallengeDetails,
  type ChallengeState,
  type Claim,
  createChallenge,
  deleteChallenge,
  getBoard,
  isOutdated,
  moveChallenge,
  nameWriteupAuthor,
  resetWriteupAuthor,
  takeWriteup,
  type WriteupAuthor,
} from "@/api"
import { claimChanges, withShownState } from "@/claims"
import { forBoard } from "@/findings"
import { covers, useLoaded } from "@/hooks/use-loaded"
import { useNow } from "@/hooks/use-now"
import { markStateSeen } from "@/seen-states"
import { serverNow } from "@/server-clock"
import { sessionUser } from "@/session-user"

/** Without a competition, there is no board to wait for. */
export const loadBoard = (competitionId: string) =>
  competitionId ? getBoard(competitionId) : new Promise<never>(() => {})

/** The answer of a change does not tell the solver or the writeup author, which only a board does. */
const keepingBoardOnly = (
  { writeup_author, solver, solved_at }: BoardChallenge,
  changed: BoardChallenge
): BoardChallenge => ({ ...changed, writeup_author, solver, solved_at })

/** An empty ID stands for no competition. */
export function useBoard(competitionId: string) {
  const { loaded, refreshFailure, refresh, retry, change } = useLoaded(
    loadBoard,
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

  /** Takes over the answer of a change on the page of the challenge. */
  async function replace(changed: BoardChallenge) {
    await changeChallenge(
      changed.id,
      Promise.resolve(changed),
      keepingBoardOnly
    )
  }

  const changeWriteupAuthor = (
    challengeId: string,
    request: Promise<{ author: WriteupAuthor | null }>
  ) =>
    changeChallenge(challengeId, request, (challenge, { author }) => ({
      ...challenge,
      writeup_author: author,
    }))

  const remove = (challengeId: string) =>
    change(deleteChallenge(challengeId), (board) => ({
      ...board,
      challenges: board.challenges.filter(({ id }) => id !== challengeId),
    }))

  async function move(
    challenge: BoardChallenge,
    to: ChallengeState,
    note = ""
  ) {
    const { id } = challenge
    // A claim may have run out since the page showed the state.
    const from = withShownState(challenge, serverNow()).state
    const expected = {
      ...challenge,
      state: to,
      state_note: note,
      state_since: new Date(serverNow()).toISOString(),
    }
    setMoving((all) => [...all, expected])
    try {
      const answer = moveChallenge(id, { from, to, note }).then((moved) => {
        const user = sessionUser()
        if (user) markStateSeen(user.id, moved)
        return forBoard(moved)
      })
      await changeChallenge(id, answer, keepingBoardOnly)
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
  const now = useNow()
  const challenges = answered.map(
    (challenge) =>
      moving.findLast(({ id }) => id === challenge.id) ??
      withShownState(challenge, now)
  )

  return {
    loaded,
    challenges,
    retry,
    refresh,
    refreshFailure,
    hasSeen: (seq: number) => covers(loaded, seq),
    create,
    replace,
    remove,
    move,
    nameWriteupAuthor: (challengeId: string, userId: string) =>
      changeWriteupAuthor(challengeId, nameWriteupAuthor(challengeId, userId)),
    takeWriteup: (challengeId: string, userId: string) =>
      changeWriteupAuthor(challengeId, takeWriteup(challengeId, userId)),
    resetWriteupAuthor: (challengeId: string) =>
      changeWriteupAuthor(challengeId, resetWriteupAuthor(challengeId)),
    ...claimChanges(changeClaim),
  }
}

export type BoardControl = ReturnType<typeof useBoard>
