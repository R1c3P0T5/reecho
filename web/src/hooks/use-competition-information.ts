import {
  type CompetitionInformation,
  type FullCompetition,
  getCompetition,
  isGone,
  isOutdated,
  updateCompetition,
} from "@/api"
import { useCompetition } from "@/hooks/use-competition"
import { useLastLoaded } from "@/hooks/use-last-loaded"
import { useLoaded } from "@/hooks/use-loaded"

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
  const { board } = useCompetition()
  const { loaded, retry, refresh, refreshFailure, change } = useLoaded(
    getCompetition,
    id
  )
  // Someone may be reading it, so it stays on the page.
  const shown = useLastLoaded(loaded)
  const isDeleted =
    loaded.state === "failed" &&
    isGone(loaded.failure) &&
    shown.state === "loaded"

  async function edit(
    base: FullCompetition,
    changes: Partial<CompetitionInformation>
  ) {
    try {
      await change(saveCompetition(base, changes), (_, saved) => saved)
    } catch (error) {
      if (isOutdated(error)) await refresh()
      throw error
    }
    // The sidebar shows its name and times.
    board.refresh()
  }

  return {
    loaded: shown,
    isDeleted,
    retry,
    refresh,
    refreshFailure: isDeleted ? undefined : refreshFailure,
    edit,
  }
}

export type CompetitionInformationControl = ReturnType<
  typeof useCompetitionInformation
>
