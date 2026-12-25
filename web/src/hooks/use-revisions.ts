import { useState } from "react"

import { type ChallengeRevision, getChallengeRevision } from "@/api"
import { useLoaded } from "@/hooks/use-loaded"
import type { Loaded } from "@/loaded"

export type Revisions = { before: ChallengeRevision; after: ChallengeRevision }

/** Names two versions of a challenge as one value. */
export const revisionRange = (challengeId: string, from: number, to: number) =>
  `${challengeId} ${from} ${to}`

export async function loadRevisions(range: string): Promise<Revisions> {
  const [challengeId, from, to] = range.split(" ")
  const [before, after] = await Promise.all(
    [from, to].map((version) =>
      getChallengeRevision(challengeId, Number(version))
    )
  )
  return { before, after }
}

/** Two versions of a challenge with their content. The last two stay until the next two arrive. */
export function useRevisions(challengeId: string, from: number, to: number) {
  const { loaded, retry } = useLoaded(
    loadRevisions,
    revisionRange(challengeId, from, to)
  )
  const [last, setLast] = useState<Revisions>()
  if (loaded.state === "loaded" && loaded.value !== last) setLast(loaded.value)
  const shown: Loaded<Revisions> =
    loaded.state === "loading" && last
      ? { state: "loaded", value: last }
      : loaded
  return { loaded: shown, retry }
}
