import type { Challenge } from "@/api"
import { isSameCategory } from "@/categories"

export type BoardFilter = { text: string; category: string; assignee: string }

export const noFilter: BoardFilter = { text: "", category: "", assignee: "" }

export const isFiltering = (filter: BoardFilter) =>
  Object.values(filter).some(Boolean)

export function filterChallenges(
  challenges: Challenge[],
  { text, category, assignee }: BoardFilter
) {
  const wanted = text.trim().toLowerCase()
  return challenges.filter(
    (challenge) =>
      (!category || isSameCategory(challenge.category, category)) &&
      (!assignee || challenge.assignees.includes(assignee)) &&
      `${challenge.name}\n${challenge.category}`.toLowerCase().includes(wanted)
  )
}
