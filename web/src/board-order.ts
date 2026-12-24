import type { BoardChallenge, ChallengeState } from "@/api"

/** Easy challenges first while open, the latest move first in every other state. */
export function challengesIn(
  state: ChallengeState,
  challenges: BoardChallenge[]
) {
  const byPoints = (a: BoardChallenge, b: BoardChallenge) =>
    (a.points ?? Infinity) - (b.points ?? Infinity) || 0
  const byLatestMove = (a: BoardChallenge, b: BoardChallenge) =>
    Date.parse(b.state_since) - Date.parse(a.state_since)
  const compare = state === "open" ? byPoints : byLatestMove
  return challenges
    .filter((challenge) => challenge.state === state)
    .sort((a, b) => compare(a, b) || (a.id < b.id ? -1 : 1))
}
