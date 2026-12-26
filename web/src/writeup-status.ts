import type { BoardChallenge } from "@/api"

/** The groups of the list, with what is left to do first. */
export const writeupGroups = [
  "missing",
  "clients_only",
  "edited",
  "unsolved",
] as const
export type WriteupGroup = (typeof writeupGroups)[number]

export const writeupGroupOf = ({
  state,
  writeup,
}: BoardChallenge): WriteupGroup => {
  if (state !== "solved") return "unsolved"
  if (!writeup) return "missing"
  return writeup.edited_by_member ? "edited" : "clients_only"
}

export const writeupFilters = ["solved", "left_to_me", "all"] as const
export type WriteupFilter = (typeof writeupFilters)[number]

export const matchesWriteupFilter = (
  challenge: BoardChallenge,
  filter: WriteupFilter,
  viewerId: string
) => {
  if (filter === "all") return true
  const group = writeupGroupOf(challenge)
  if (filter === "solved") return group !== "unsolved"
  return (
    (group === "missing" || group === "clients_only") &&
    challenge.writeup_author?.id === viewerId
  )
}

export const solvedWithoutWriteup = (challenges: BoardChallenge[]) =>
  challenges.filter((each) => writeupGroupOf(each) === "missing")
