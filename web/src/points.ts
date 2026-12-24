import type { Challenge, ChallengeState } from "@/api"

/** Counts a challenge without points as 0. */
export const pointsOf = (challenges: Challenge[]) =>
  challenges.reduce((total, { points }) => total + (points ?? 0), 0)

export const countInState = (challenges: Challenge[], wanted: ChallengeState) =>
  challenges.filter(({ state }) => state === wanted).length
