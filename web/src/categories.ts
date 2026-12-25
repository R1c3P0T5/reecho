import type { Challenge } from "@/api"

export const isSameCategory = (one: string, other: string) =>
  one.toLowerCase() === other.toLowerCase()

/** The category as the list spells it, if the list has it. */
export const knownCategory = (category: string, categories: string[]) =>
  categories.find((known) => isSameCategory(known, category)) ?? category

const commonCategories = ["web", "pwn", "rev", "crypto", "forensics", "misc"]

/** The categories to offer: those of the competition, then the common ones. */
export const suggestedCategories = (categories: string[]) => [
  ...categories,
  ...commonCategories.filter(
    (common) => !categories.some((known) => isSameCategory(known, common))
  ),
]

export function categoriesOf(challenges: Challenge[]) {
  const names = challenges.map(({ category }) => category).filter(Boolean)
  return [...new Set(names.map((name) => knownCategory(name, names)))].sort(
    (one, other) => one.localeCompare(other)
  )
}
