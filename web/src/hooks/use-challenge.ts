import {
  addComment,
  addFinding,
  type Challenge,
  type ChallengeDetails,
  type ChallengeState,
  editChallenge,
  editFinding,
  type FindingDetails,
  type FlagDetails,
  type FlagJudgmentDetails,
  type FullChallenge,
  getChallenge,
  isGone,
  isOutdated,
  judgeFinding,
  judgeFlag,
  moveChallenge,
  saveFlag,
  undoVerdict,
  type VerdictDetails,
} from "@/api"
import { claimChanges, withShownState } from "@/claims"
import { forBoard, withComment, withFinding } from "@/findings"
import { withFlag } from "@/flags"
import { useCompetition } from "@/hooks/use-competition"
import { useLastLoaded } from "@/hooks/use-last-loaded"
import { covers, useLoaded } from "@/hooks/use-loaded"
import { useNow } from "@/hooks/use-now"
import { useWorkFromFinding } from "@/hooks/use-work-from-finding"
import { serverNow } from "@/server-clock"

export async function loadChallenge(id: string) {
  const { cursor, ...challenge } = await getChallenge(id)
  return { challenge, cursor }
}

export function useChallenge(id: string) {
  const { board } = useCompetition()
  const { loaded, retry, change, refresh, refreshFailure } = useLoaded(
    loadChallenge,
    id
  )
  // Someone may be reading or editing it, so it stays on the page.
  const answered = useLastLoaded(loaded)
  const now = useNow()
  const workFromFinding = useWorkFromFinding(id)
  const shown =
    answered.state === "loaded"
      ? {
          ...answered,
          value: {
            ...answered.value,
            challenge: withShownState(answered.value.challenge, now),
          },
        }
      : answered
  const isDeleted =
    loaded.state === "failed" &&
    isGone(loaded.failure) &&
    shown.state === "loaded"

  async function changeChallenge<Answer>(
    request: Promise<Answer>,
    apply: (challenge: FullChallenge, answer: Answer) => FullChallenge
  ) {
    try {
      const answer = await change(
        request,
        ({ challenge, ...rest }, answer) => ({
          ...rest,
          challenge: apply(challenge, answer),
        })
      )
      if (shown.state === "loaded") {
        board.replace(forBoard(apply(shown.value.challenge, answer)))
      }
      return answer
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

  const move = (challenge: Challenge, to: ChallengeState, note = "") => {
    // A claim may have run out since the page showed the state.
    const from = withShownState(challenge, serverNow()).state
    return show(moveChallenge(id, { from, to, note }))
  }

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

  async function add(details: FindingDetails) {
    const known = shown.state === "loaded" ? shown.value.challenge.claims : []
    const finding = await changeChallenge(addFinding(id, details), withFinding)
    // The finding is saved, so the form does not wait, and a failure only leaves out the notice.
    workFromFinding
      .find(finding, known)
      .then((claim) => claim && refresh())
      .catch(() => {})
    return finding
  }

  return {
    loaded: shown,
    otherChallenges: board.challenges.filter(
      (challenge) => challenge.id !== id
    ),
    isDeleted,
    retry,
    refresh,
    refreshAll,
    refreshFailure: isDeleted
      ? undefined
      : (refreshFailure ?? board.refreshFailure),
    hasSeen: (seq: number) => covers(loaded, seq),
    edit,
    move,
    addFinding: add,
    workFromFinding: workFromFinding.started,
    dismissWorkFromFinding: workFromFinding.dismiss,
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
