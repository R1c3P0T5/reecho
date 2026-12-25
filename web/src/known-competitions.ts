import type { Competition } from "@/api"
import { isSameHandle } from "@/team-handle"

type Named = Pick<Competition, "id" | "team" | "handle">

/** What the answers so far told of the handle of each competition, by ID. */
const known = new Map<string, Named>()

export function rememberCompetition({ id, team, handle }: Named) {
  known.set(id, { id, team, handle })
}

/** Forgets the others of the team, so that a deleted one does not keep its handle. */
export function rememberCompetitionsOf(teamId: string, competitions: Named[]) {
  for (const { id, team } of known.values()) {
    if (team === teamId) known.delete(id)
  }
  competitions.forEach(rememberCompetition)
}

export const knownCompetition = (teamId: string, handle: string) =>
  [...known.values()].find(
    (each) => each.team === teamId && isSameHandle(each.handle, handle)
  )

/** The addresses that pages have had, which the history still holds after a rename. */
const visited = new Map<string, string>()

const namesOf = (teamHandle: string, handle: string) =>
  `${teamHandle}/${handle}`.toLowerCase()

export function rememberVisit(teamHandle: string, handle: string, id: string) {
  visited.set(namesOf(teamHandle, handle), id)
}

export const visitedCompetition = (teamHandle: string, handle: string) =>
  visited.get(namesOf(teamHandle, handle))

/** The next account must not learn of them. */
export const forgetVisits = () => visited.clear()
