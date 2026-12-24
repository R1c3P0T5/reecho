import { useState } from "react"

import {
  type Challenge,
  type ChallengeState,
  isGone,
  type RequestError,
} from "@/api"

export type NotedState = "stuck" | "closed"

const takesNote = (state: ChallengeState): state is NotedState =>
  state === "stuck" || state === "closed"

type Question = {
  challenge: Challenge
  to: NotedState
  open: boolean
  /** Whether the server refused the move because the challenge had changed. */
  hasConflict: boolean
}
type FailedMove = { challenge: Challenge; failure: RequestError }

/** Asks for a note where the state has one, and moves the challenge at once otherwise. */
export function useMoves(
  /** The challenges as they are now. */
  challenges: Challenge[],
  move: (
    challenge: Challenge,
    to: ChallengeState,
    note?: string
  ) => Promise<void>
) {
  const [question, setQuestion] = useState<Question>()
  const [failed, setFailed] = useState<FailedMove>()

  const latest = (moved: Challenge) =>
    challenges.find(({ id }) => id === moved.id)

  // It keeps the state that the user saw, so that the server refuses a move that another member changed.
  const asked = question?.hasConflict
    ? (latest(question.challenge) ?? question.challenge)
    : question?.challenge

  async function requestMove(challenge: Challenge, to: ChallengeState) {
    setFailed(undefined)
    if (takesNote(to))
      return setQuestion({ challenge, to, open: true, hasConflict: false })
    try {
      await move(challenge, to)
    } catch (error) {
      setFailed({ challenge, failure: error as RequestError })
    }
  }

  /** Leaves a failure to the dialog, unless there is nothing left to move. */
  async function answer(note: string) {
    if (!question || !asked) return
    try {
      await move(asked, question.to, note)
    } catch (error) {
      const { code } = error as RequestError
      if (code === "state_changed") {
        setQuestion((current) => current && { ...current, hasConflict: true })
      }
      if (!isGone(error)) throw error
      setFailed({ challenge: asked, failure: error as RequestError })
    }
  }

  return {
    requestMove,
    question: question && asked && { ...question, challenge: asked },
    answer,
    // The closing dialog still shows the question.
    closeQuestion: () => setQuestion(question && { ...question, open: false }),
    failed: failed && { ...failed, latest: latest(failed.challenge) },
    dismissFailure: () => setFailed(undefined),
  }
}

/** What `useMoves` has to tell and to ask. */
export type MoveOutcome = Omit<ReturnType<typeof useMoves>, "requestMove">
