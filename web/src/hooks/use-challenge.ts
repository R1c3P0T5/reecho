import { useMemo, useState } from "react"

import {
  assignChallenge,
  type Board,
  type Challenge,
  type ChallengeDetails,
  type ChallengeState,
  type Claim,
  type ClaimDetails,
  claimWork,
  editChallenge,
  type FullChallenge,
  getBoard,
  getChallenge,
  isGone,
  isOutdated,
  moveChallenge,
  releaseClaim,
  renewClaim,
  unassignChallenge,
} from "@/api"
import { withClaim, withStartedWork } from "@/claims"
import { type Loaded, useLoaded } from "@/hooks/use-loaded"

async function loadChallenge(id: string) {
  const { cursor, ...challenge } = await getChallenge(id)
  return { challenge, cursor }
}

/** Waits as long as the challenge has not told its competition. */
const loadBoard = (competitionId?: string) =>
  competitionId ? getBoard(competitionId) : new Promise<never>(() => {})

type Content = Pick<Board, "competition" | "challenges"> & {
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
  const { competition, challenges } = board.value
  // The board of the last page stays until the next one is requested.
  if (competition.id !== challenge.competition) return { state: "loading" }
  return { state: "loaded", value: { challenge, competition, challenges } }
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

  async function show(request: Promise<FullChallenge>) {
    try {
      await change(request, (content, challenge) => ({
        ...content,
        challenge,
      }))
    } catch (error) {
      if (isOutdated(error)) await refresh()
      throw error
    }
  }

  const edit = (version: number, changes: Partial<ChallengeDetails>) =>
    show(editChallenge(id, version, changes))

  const move = (challenge: Challenge, to: ChallengeState, note = "") =>
    show(moveChallenge(id, { from: challenge.state, to, note }))

  const assign = (userId: string) =>
    show(assignChallenge(id, userId).then(() => getChallenge(id)))

  const unassign = (userId: string) =>
    show(unassignChallenge(id, userId).then(() => getChallenge(id)))

  async function changeClaim(request: Promise<Claim>, apply = withClaim) {
    try {
      await change(request, ({ challenge, ...rest }, claim) => ({
        ...rest,
        challenge: apply(challenge, claim),
      }))
    } catch (error) {
      if (isOutdated(error)) await refresh()
      throw error
    }
  }

  const refreshAll = async () => {
    await Promise.all([refresh(), board.refresh()])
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
    hasSeen: (seq: number) =>
      loaded.state === "loaded" && loaded.value.cursor >= seq,
    hasSeenOnBoard: (seq: number) =>
      board.loaded.state === "loaded" && board.loaded.value.cursor >= seq,
    edit,
    move,
    assign,
    unassign,
    claim: (_: Challenge, work: ClaimDetails) =>
      changeClaim(claimWork(id, work), withStartedWork),
    renew: (_: Challenge, claim: Claim) => changeClaim(renewClaim(claim.id)),
    release: (_: Challenge, claim: Claim) =>
      changeClaim(releaseClaim(claim.id)),
  }
}

export type ChallengeControl = ReturnType<typeof useChallenge>
