import type { Challenge } from "@/api"

export const isSameCategory = (one: string, other: string) =>
  one.toLowerCase() === other.toLowerCase()

/** The category as the list spells it, if the list has it. */
export const knownCategory = (category: string, categories: string[]) =>
  categories.find((known) => isSameCategory(known, category)) ?? category

export function categoriesOf(challenges: Challenge[]) {
  const names = challenges.map(({ category }) => category).filter(Boolean)
  return [...new Set(names.map((name) => knownCategory(name, names)))].sort(
    (one, other) => one.localeCompare(other)
  )
}
