import { useState } from "react"

import type { Challenge, ChallengeState } from "@/api"

/** Work in progress first. */
const openingStates: ChallengeState[] = ["doing", "stuck", "review", "open"]

/** Which columns are visible: a phone has room for one, and the closed one folds. */
export function useBoardView(challenges: Challenge[]) {
  const [chosenState, setChosenState] = useState<ChallengeState>()
  const [closedIsFolded, setClosedIsFolded] = useState(true)

  // Chosen once, so that the column does not change when it runs empty.
  if (!chosenState && challenges.length > 0) {
    setChosenState(
      openingStates.find((state) =>
        challenges.some((challenge) => challenge.state === state)
      ) ?? "doing"
    )
  }

  function show(state: ChallengeState) {
    setChosenState(state)
    if (state === "closed") setClosedIsFolded(false)
  }

  return {
    shownState: chosenState ?? "doing",
    show,
    closedIsFolded,
    setClosedIsFolded,
  }
}
