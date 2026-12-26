import { useState } from "react"

import type { BoardChallenge, ChallengeState } from "@/api"

/** Work in progress first. */
const openingStates: ChallengeState[] = [
  "doing",
  "stuck",
  "review",
  "open",
  "solved",
  "closed",
]

const openingState = (challenges: BoardChallenge[]) =>
  openingStates.find((state) =>
    challenges.some((challenge) => challenge.state === state)
  )

/** Which column a phone shows, because it has room for one. */
export function useBoardView(challenges: BoardChallenge[]) {
  const [chosenState, setChosenState] = useState<ChallengeState>()
  const [followedId, setFollowedId] = useState<string>()

  // Chosen once, so that the column does not change when it runs empty.
  if (!chosenState && challenges.length > 0) {
    setChosenState(openingState(challenges))
  }

  function show(state: ChallengeState) {
    setFollowedId(undefined)
    setChosenState(state)
  }

  const followed = challenges.find(({ id }) => id === followedId)
  const shownState = followed?.state ?? chosenState ?? "doing"

  /** Turns to a column with a challenge, if the shown one has none of these. */
  function reveal(found: BoardChallenge[]) {
    if (found.some(({ state }) => state === shownState)) return
    const state = openingState(found)
    if (state) show(state)
  }

  return {
    shownState,
    show,
    reveal,
    /** Shows whichever column the challenge is in, until show(). */
    follow: setFollowedId,
  }
}

export type BoardView = ReturnType<typeof useBoardView>
