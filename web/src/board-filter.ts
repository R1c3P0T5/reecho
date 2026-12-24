import type { BoardChallenge } from "@/api"
import { isSameCategory } from "@/categories"
import { isUnclaimed } from "@/claims"

export type BoardFilter = {
  text: string
  category: string
  assignee: string
  /** "true" for only the challenges that nobody works on. */
  unclaimed: string
}

export const noFilter: BoardFilter = {
  text: "",
  category: "",
  assignee: "",
  unclaimed: "",
}

export const isFiltering = (filter: BoardFilter) =>
  Object.values(filter).some(Boolean)

export function filterChallenges(
  challenges: BoardChallenge[],
  { text, category, assignee, unclaimed }: BoardFilter,
  now: number
) {
  const wanted = text.trim().toLowerCase()
  return challenges.filter(
    (challenge) =>
      (!category || isSameCategory(challenge.category, category)) &&
      (!assignee || challenge.assignees.includes(assignee)) &&
      (!unclaimed || isUnclaimed(challenge, now)) &&
      `${challenge.name}\n${challenge.category}`.toLowerCase().includes(wanted)
  )
}
