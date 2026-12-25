import { useState } from "react"

import {
  type CompetitionInformation,
  type FullCompetition,
  getBoard,
  getCompetition,
  isGone,
  isOutdated,
  updateCompetition,
} from "@/api"
import { covers, useLoaded } from "@/hooks/use-loaded"
import type { Loaded } from "@/loaded"

/** Asks for the board first: its cursor then covers the competition too. */
export async function loadCompetitionInformation(id: string) {
  const { cursor, challenges } = await getBoard(id)
  const competition = await getCompetition(id)
  return { competition, challenges, cursor }
}

type Content = Awaited<ReturnType<typeof loadCompetitionInformation>>

/** The server takes the name and the times with every change. */
function saveCompetition(
  { id, version, name, starts_at, ends_at }: FullCompetition,
  changes: Partial<CompetitionInformation>
) {
  return updateCompetition(id, {
    name,
    starts_at,
    ends_at,
    ...changes,
    version,
  })
}

export function useCompetitionInformation(id: string) {
  const { loaded, retry, refresh, refreshFailure, change } = useLoaded(
    loadCompetitionInformation,
    id
  )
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

  async function edit(
    base: FullCompetition,
    changes: Partial<CompetitionInformation>
  ) {
    try {
      await change(saveCompetition(base, changes), (content, competition) => ({
        ...content,
        competition,
      }))
    } catch (error) {
      if (isOutdated(error)) await refresh()
      throw error
    }
  }

  return {
    loaded: shown,
    isDeleted,
    retry,
    refresh,
    refreshFailure: isDeleted ? undefined : refreshFailure,
    hasSeen: (seq: number) => covers(loaded, seq),
    edit,
  }
}

export type CompetitionInformationControl = ReturnType<
  typeof useCompetitionInformation
>
