import type { BoardChallenge } from "@/api"
import { isSameCategory } from "@/categories"
import { needsAttention } from "@/claims"
import { hasFlagToCheck } from "@/flags"

export type BoardFilter = {
  text: string
  category: string
  assignee: string
  /** "true" for only the challenges that need attention. */
  attention: string
  /** "true" for only the challenges with a flag to check. */
  unsubmitted: string
}

export const noFilter: BoardFilter = {
  text: "",
  category: "",
  assignee: "",
  attention: "",
  unsubmitted: "",
}

export const isFiltering = (filter: BoardFilter) =>
  Object.values(filter).some(Boolean)

export function filterChallenges(
  challenges: BoardChallenge[],
  { text, category, assignee, attention, unsubmitted }: BoardFilter,
  now: number
) {
  const wanted = text.trim().toLowerCase()
  return challenges.filter(
    (challenge) =>
      (!category || isSameCategory(challenge.category, category)) &&
      (!assignee || challenge.assignees.includes(assignee)) &&
      (!attention || needsAttention(challenge, now)) &&
      (!unsubmitted || hasFlagToCheck(challenge)) &&
      `${challenge.name}\n${challenge.category}`.toLowerCase().includes(wanted)
  )
}
