import type { BoardChallenge, ChallengeState } from "@/api"
import { challengesIn } from "@/board-order"
import { ownChallenges } from "@/own-challenges"

const otherStates: ChallengeState[] = [
  "doing",
  "stuck",
  "review",
  "open",
  "solved",
  "closed",
]

/** The order without input: own challenges, then the others by state. */
export function jumpOrder(
  challenges: BoardChallenge[],
  userId: string,
  now: number
) {
  const own = ownChallenges(challenges, userId, now).map(
    ({ challenge }) => challenge
  )
  const ownIds = new Set(own.map(({ id }) => id))
  const others = challenges.filter(({ id }) => !ownIds.has(id))
  return [
    ...own,
    ...otherStates.flatMap((state) => challengesIn(state, others)),
  ]
}

/** Ignores case and the width of characters. */
const fold = (value: string) => value.normalize("NFKC").toLowerCase()

/** Those whose name or category contains every word of the query. */
export function matchingChallenges(
  challenges: BoardChallenge[],
  query: string
) {
  const words = fold(query).split(/\s+/).filter(Boolean)
  return challenges.filter(({ name, category }) => {
    const text = fold(`${name}\n${category}`)
    return words.every((word) => text.includes(word))
  })
}
