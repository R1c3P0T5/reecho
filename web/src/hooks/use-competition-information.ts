import {
  type CompetitionInformation,
  type FullCompetition,
  getCompetition,
  isGone,
  isOutdated,
  removeCompetitionLogo,
  setCompetitionCTFtimeLogo,
  setCompetitionLogo,
  updateCompetition,
} from "@/api"
import type { LogoChoice } from "@/components/logo-field"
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
    let saved: FullCompetition
    try {
      saved = await change(saveCompetition(base, changes), (_, saved) => saved)
    } catch (error) {
      if (isOutdated(error)) await refresh()
      throw error
    }
    // The sidebar shows its name and times.
    board.refresh()
    return saved
  }

  async function changeLogo(choice: Exclude<LogoChoice, undefined>) {
    if (choice) {
      const saved =
        choice instanceof File
          ? setCompetitionLogo(id, choice)
          : setCompetitionCTFtimeLogo(id, choice.event)
      await change(saved, (_, saved) => saved)
    } else {
      await change(removeCompetitionLogo(id), (value) => ({
        ...value,
        logo: null,
      }))
    }
  }

  return {
    loaded: shown,
    isDeleted,
    retry,
    refresh,
    refreshFailure: isDeleted ? undefined : refreshFailure,
    edit,
    changeLogo,
  }
}

export type CompetitionInformationControl = ReturnType<
  typeof useCompetitionInformation
>
