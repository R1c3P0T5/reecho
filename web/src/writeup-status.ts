import type { BoardChallenge } from "@/api"

export type WriteupStatus = "missing" | "clients_only" | "edited"

export const writeupStatusOf = ({ writeup }: BoardChallenge): WriteupStatus => {
  if (!writeup) return "missing"
  return writeup.edited_by_member ? "edited" : "clients_only"
}

export const writeupFilters = [
  "left_to_me",
  "solved_missing",
  "clients_only",
] as const
export type WriteupFilter = (typeof writeupFilters)[number]

const isSolvedMissing = (challenge: BoardChallenge) =>
  challenge.state === "solved" && !challenge.writeup

export const matchesWriteupFilter = (
  challenge: BoardChallenge,
  filter: WriteupFilter,
  viewerId: string
) => {
  if (filter === "left_to_me") {
    return (
      challenge.state === "solved" &&
      challenge.writeup_author?.id === viewerId &&
      isWriteupLeft(challenge)
    )
  }
  if (filter === "solved_missing") return isSolvedMissing(challenge)
  return writeupStatusOf(challenge) === "clients_only"
}

/** What is left to do comes first. A closed challenge without a writeup has nothing left. */
function rank(challenge: BoardChallenge) {
  if (isSolvedMissing(challenge)) return 0
  const status = writeupStatusOf(challenge)
  if (status === "clients_only") return 1
  if (status === "edited") return 3
  return challenge.state === "closed" ? 4 : 2
}

/** Whether someone still has to write or to read the writeup. */
export const isWriteupLeft = (challenge: BoardChallenge) => rank(challenge) < 2

/** Keeps the order of the board within each rank. */
export const byRemainingWork = (challenges: BoardChallenge[]) =>
  challenges.toSorted((one, other) => rank(one) - rank(other))
