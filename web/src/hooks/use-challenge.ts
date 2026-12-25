import { useMemo, useState } from "react"

import {
  addComment,
  addFinding,
  assignChallenge,
  type Board,
  type Challenge,
  type ChallengeDetails,
  type ChallengeState,
  editChallenge,
  editFinding,
  type FindingDetails,
  type FlagDetails,
  type FlagJudgmentDetails,
  type FullChallenge,
  getBoard,
  getChallenge,
  isGone,
  isOutdated,
  judgeFinding,
  judgeFlag,
  moveChallenge,
  saveFlag,
  unassignChallenge,
  undoVerdict,
  type VerdictDetails,
} from "@/api"
import { claimChanges } from "@/claims"
import { forBoard, withComment, withFinding } from "@/findings"
import { withFlag } from "@/flags"
import { covers, useLoaded } from "@/hooks/use-loaded"
import type { Loaded } from "@/loaded"

export async function loadChallenge(id: string) {
  const { cursor, ...challenge } = await getChallenge(id)
  return { challenge, cursor }
}

/** Waits as long as the challenge has not told its competition. */
export const loadBoard = (competitionId?: string) =>
  competitionId ? getBoard(competitionId) : new Promise<never>(() => {})

type Content = Pick<Board, "competition" | "challenges" | "cursor"> & {
  challenge: FullChallenge
}

/** The board tells the competition and the other challenges. */
function withBoard(
  loaded: Loaded<{ challenge: FullChallenge }>,
  board: Loaded<Board>
): Loaded<Content> {
  if (loaded.state !== "loaded") return loaded
  if (board.state !== "loaded") return board
  const { challenge } = loaded.value
  const { competition, cursor } = board.value
  // The board of the last page stays until the next one is requested.
  if (competition.id !== challenge.competition) return { state: "loading" }
  const challenges = board.value.challenges.map((each) =>
    each.id === challenge.id ? forBoard(challenge) : each
  )
  return {
    state: "loaded",
    value: { challenge, competition, challenges, cursor },
  }
}

export function useChallenge(id: string) {
  const { loaded, retry, change, refresh, refreshFailure } = useLoaded(
    loadChallenge,
    id
  )
  const [competitionId, setCompetitionId] = useState<string>()
  if (loaded.state === "loaded") {
    const { competition } = loaded.value.challenge
    if (competition !== competitionId) setCompetitionId(competition)
  }
  const board = useLoaded(loadBoard, competitionId)

  const content = useMemo(
    () => withBoard(loaded, board.loaded),
    [loaded, board.loaded]
  )
  const [lastContent, setLastContent] = useState<Content>()
  if (content.state === "loaded" && content.value !== lastContent) {
    setLastContent(content.value)
  }

  // Someone may be reading or editing it, so it stays on the page.
  const shown: Loaded<Content> =
    content.state === "failed" && lastContent?.challenge.id === id
      ? { state: "loaded", value: lastContent }
      : content
  const isDeleted =
    loaded.state === "failed" &&
    isGone(loaded.failure) &&
    shown.state === "loaded"

  async function changeChallenge<Answer>(
    request: Promise<Answer>,
    apply: (challenge: FullChallenge, answer: Answer) => FullChallenge
  ) {
    try {
      return await change(request, ({ challenge, ...rest }, answer) => ({
        ...rest,
        challenge: apply(challenge, answer),
      }))
    } catch (error) {
      if (isOutdated(error)) await refresh()
      throw error
    }
  }

  async function show(request: Promise<FullChallenge>) {
    await changeChallenge(request, (_, challenge) => challenge)
  }

  const edit = (version: number, changes: Partial<ChallengeDetails>) =>
    show(editChallenge(id, version, changes))

  const move = (challenge: Challenge, to: ChallengeState, note = "") =>
    show(moveChallenge(id, { from: challenge.state, to, note }))

  const assign = (userId: string) =>
    show(assignChallenge(id, userId).then(() => getChallenge(id)))

  const unassign = (userId: string) =>
    show(unassignChallenge(id, userId).then(() => getChallenge(id)))

  const refreshAll = async () => {
    await Promise.all([refresh(), board.refresh()])
  }

  const saveFinding = async (
    number: number,
    version: number,
    changes: Partial<FindingDetails>
  ) => {
    await changeChallenge(
      editFinding(id, number, version, changes),
      withFinding
    )
  }

  const challenges = shown.state === "loaded" ? shown.value.challenges : []
  return {
    loaded: shown,
    otherChallenges: challenges.filter((challenge) => challenge.id !== id),
    isDeleted,
    retry: () => {
      retry()
      board.retry()
    },
    refresh,
    refreshBoard: board.refresh,
    refreshAll,
    refreshFailure: isDeleted
      ? undefined
      : (refreshFailure ?? board.refreshFailure),
    hasSeen: (seq: number) => covers(loaded, seq),
    hasSeenOnBoard: (seq: number) => covers(board.loaded, seq),
    edit,
    move,
    assign,
    unassign,
    addFinding: (details: FindingDetails) =>
      changeChallenge(addFinding(id, details), withFinding),
    editFinding: saveFinding,
    comment: (text: string, finding?: number) =>
      changeChallenge(addComment(id, text, finding), (challenge, comment) =>
        withComment(challenge, comment, finding)
      ),
    judgeFinding: (number: number, version: number, verdict: VerdictDetails) =>
      changeChallenge(judgeFinding(id, number, version, verdict), withFinding),
    undoVerdict: async (number: number, version: number) => {
      await changeChallenge(undoVerdict(id, number, version), withFinding)
    },
    saveFlag: async (details: FlagDetails) => {
      const saved = await changeChallenge(saveFlag(id, details), withFlag)
      // It can move the challenge, which the answer does not tell.
      await refresh()
      return saved
    },
    judgeFlag: async (flagId: string, judgment: FlagJudgmentDetails) => {
      await changeChallenge(judgeFlag(flagId, judgment), withFlag)
      await refresh()
    },
    ...claimChanges<FullChallenge>(changeChallenge),
  }
}

export type ChallengeControl = ReturnType<typeof useChallenge>
