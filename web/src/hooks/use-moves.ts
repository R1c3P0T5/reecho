import { useState } from "react"

import {
  type Challenge,
  type ChallengeState,
  isGone,
  RequestError,
} from "@/api"
import { useLateFailure } from "@/hooks/use-late-failure"

export type NotedState = "stuck" | "closed"

const takesNote = (state: ChallengeState): state is NotedState =>
  state === "stuck" || state === "closed"

type Question<Kind> = {
  challenge: Kind
  to: NotedState
  open: boolean
  /** Whether the server refused the move because the challenge had changed. */
  hasConflict: boolean
}
type FailedMove<Kind> = { challenge: Kind; failure: RequestError }

/** Asks for a note where the state has one, and moves the challenge at once otherwise. */
export function useMoves<Kind extends Challenge>(
  /** The challenges as they are now. */
  challenges: Kind[],
  move: (challenge: Kind, to: ChallengeState, note?: string) => Promise<void>
) {
  const [question, setQuestion] = useState<Question<Kind>>()
  const [failed, setFailed] = useState<FailedMove<Kind>>()
  const takeOverLate = useLateFailure()

  const latest = (moved: Kind) => challenges.find(({ id }) => id === moved.id)

  // It keeps the state that the user saw, so that the server refuses a move that another member changed.
  const asked = question?.hasConflict
    ? (latest(question.challenge) ?? question.challenge)
    : question?.challenge

  async function requestMove(challenge: Kind, to: ChallengeState) {
    setFailed(undefined)
    if (takesNote(to))
      return setQuestion({ challenge, to, open: true, hasConflict: false })
    try {
      await move(challenge, to)
    } catch (error) {
      if (takeOverLate(challenge, error)) return
      setFailed({ challenge, failure: error as RequestError })
    }
  }

  /** Tells that the challenge has changed since the user saw it, and sends nothing. */
  const refuseMove = (challenge: Kind) =>
    setFailed({ challenge, failure: new RequestError(409, "state_changed") })

  /** Leaves a failure to the dialog, unless there is nothing left to move. */
  async function answer(note: string) {
    if (!question || !asked) return
    try {
      await move(asked, question.to, note)
    } catch (error) {
      if (takeOverLate(asked, error)) return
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
    refuseMove,
    question: question && asked && { ...question, challenge: asked },
    answer,
    // The closing dialog still shows the question.
    closeQuestion: () => setQuestion(question && { ...question, open: false }),
    failed: failed && { ...failed, latest: latest(failed.challenge) },
    dismissFailure: () => setFailed(undefined),
  }
}

/** What `useMoves` has to tell and to ask. */
export type MoveOutcome = Omit<
  ReturnType<typeof useMoves>,
  "requestMove" | "refuseMove"
>
