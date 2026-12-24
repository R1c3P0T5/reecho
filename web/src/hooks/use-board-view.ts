import { useState } from "react"

import type { BoardChallenge, ChallengeState } from "@/api"

/** Work in progress first. */
const openingStates: ChallengeState[] = ["doing", "stuck", "review", "open"]

/** Which column a phone shows, because it has room for one. */
export function useBoardView(challenges: BoardChallenge[]) {
  const [chosenState, setChosenState] = useState<ChallengeState>()
  const [followedId, setFollowedId] = useState<string>()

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
  }

  const followed = challenges.find(({ id }) => id === followedId)
  return {
    shownState: followed?.state ?? chosenState ?? "doing",
    show,
    /** Shows whichever column the challenge is in, until show(). */
    follow: setFollowedId,
  }
}

export type BoardView = ReturnType<typeof useBoardView>
