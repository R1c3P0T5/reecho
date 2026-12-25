import { useEffect } from "react"

import { type Flag, getFlags } from "@/api"
import { useLoaded } from "@/hooks/use-loaded"

export const loadFlagTexts = async (challengeId: string) =>
  new Map((await getFlags(challengeId)).map(({ id, text }) => [id, text]))

const noTexts: ReadonlyMap<string, string> = new Map()

/** The texts of the flags by ID. A text never changes, so only a new flag asks for them again. */
export function useFlagTexts(challengeId: string, flags: Flag[]) {
  const { loaded, refresh, refreshFailure, retry } = useLoaded(
    loadFlagTexts,
    challengeId
  )
  const isLoaded = loaded.state === "loaded"
  const texts = isLoaded ? loaded.value : noTexts
  const missing = flags
    .filter(({ id }) => !texts.has(id))
    .map(({ id }) => id)
    .join()

  useEffect(() => {
    if (isLoaded && missing) refresh()
  }, [isLoaded, missing, refresh])

  if (loaded.state === "failed") {
    return { texts, failure: loaded.failure, retry }
  }
  return { texts, failure: refreshFailure, retry: refresh }
}
