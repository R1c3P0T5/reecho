import { useState } from "react"

import type { Challenge, ChallengeState } from "@/api"

/** Work in progress first. */
const openingStates: ChallengeState[] = ["doing", "stuck", "review", "open"]

/** Which columns are visible: a phone has room for one, and the closed one folds. */
export function useBoardView(challenges: Challenge[]) {
  const [chosenState, setChosenState] = useState<ChallengeState>()
  const [followedId, setFollowedId] = useState<string>()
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
    setFollowedId(undefined)
    setChosenState(state)
    if (state === "closed") setClosedIsFolded(false)
  }

  const followed = challenges.find(({ id }) => id === followedId)
  return {
    shownState: followed?.state ?? chosenState ?? "doing",
    show,
    /** Shows whichever column the challenge is in, until show(). */
    follow: setFollowedId,
    closedIsFolded,
    setClosedIsFolded,
  }
}

export type BoardView = ReturnType<typeof useBoardView>
