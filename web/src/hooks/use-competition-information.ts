import { useState } from "react"

import { getBoard, getCompetition, isGone } from "@/api"
import { covers, type Loaded, useLoaded } from "@/hooks/use-loaded"

/** Asks for the board first: its cursor then covers the competition too. */
async function loadContent(id: string) {
  const { cursor, challenges } = await getBoard(id)
  const competition = await getCompetition(id)
  return { competition, challenges, cursor }
}

type Content = Awaited<ReturnType<typeof loadContent>>

export function useCompetitionInformation(id: string) {
  const { loaded, retry, refresh, refreshFailure } = useLoaded(loadContent, id)
  const [lastContent, setLastContent] = useState<Content>()
  if (loaded.state === "loaded" && loaded.value !== lastContent) {
    setLastContent(loaded.value)
  }

  // Someone may be reading it, so it stays on the page.
  const isDeleted =
    loaded.state === "failed" &&
    isGone(loaded.failure) &&
    lastContent?.competition.id === id
  const shown: Loaded<Content> =
    isDeleted && lastContent ? { state: "loaded", value: lastContent } : loaded

  return {
    loaded: shown,
    isDeleted,
    retry,
    refresh,
    refreshFailure: isDeleted ? undefined : refreshFailure,
    hasSeen: (seq: number) => covers(loaded, seq),
  }
}

export type CompetitionInformationControl = ReturnType<
  typeof useCompetitionInformation
>
