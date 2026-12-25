import type { Competition, Membership } from "@/api"

const endOf = ({ ends_at }: Competition) =>
  ends_at ? Date.parse(ends_at) : Number.POSITIVE_INFINITY

/** The one that ends first comes first, and those without an end last. */
export const byEnd = (a: Competition, b: Competition) =>
  // Two infinite times have no difference.
  (endOf(a) === endOf(b) ? 0 : endOf(a) - endOf(b)) ||
  a.name.localeCompare(b.name)

/** The name of the team, when another team has a competition of the same name. */
export function teamToTell(
  { name, team }: Pick<Competition, "name" | "team">,
  competitions: Competition[],
  teams: Membership[]
) {
  const isShared = competitions.some(
    (other) => other.name === name && other.team !== team
  )
  return isShared ? teams.find(({ id }) => id === team)?.name : undefined
}
