import { type ChallengeState, challengeStates } from "@/api"
import { storeChoice, storedChoices } from "@/stored-choice"

const key = "collapsed-columns"
/** The width of Tailwind's `md`. A narrower screen shows one column at a time. */
const wide = matchMedia("(width >= 48rem)")
const none: readonly ChallengeState[] = []

const read = (): readonly ChallengeState[] =>
  storedChoices(key, challengeStates) ?? ["closed"]

let collapsed = read()
const listeners = new Set<() => void>()

function change(next: readonly ChallengeState[]) {
  collapsed = next
  for (const listener of listeners) listener()
}

// Another tab changed them.
addEventListener("storage", (event) => {
  if (event.key === key || event.key === null) change(read())
})

export function subscribeToCollapsedColumns(listener: () => void) {
  listeners.add(listener)
  wide.addEventListener("change", listener)
  return () => {
    listeners.delete(listener)
    wide.removeEventListener("change", listener)
  }
}

export const collapsedColumns = () => (wide.matches ? collapsed : none)

export function toggleColumn(state: ChallengeState) {
  const next = collapsed.includes(state)
    ? collapsed.filter((each) => each !== state)
    : [...collapsed, state]
  storeChoice(key, next.join(" "))
  change(next)
}
