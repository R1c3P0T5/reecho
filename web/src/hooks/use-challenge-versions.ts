import { createContext, useContext } from "react"

import { getChallengeVersions } from "@/api"
import { useVersionPages } from "@/hooks/use-version-pages"

export const loadNewestChallengeVersions = (challengeId: string) =>
  getChallengeVersions(challengeId)

/** The versions of a challenge, which grow with every new `latest` one. */
export const useVersionList = (challengeId: string, latest: number) =>
  useVersionPages(
    loadNewestChallengeVersions,
    getChallengeVersions,
    challengeId,
    // A challenge at its first version shows nothing of them.
    latest > 1 ? latest : null
  )

/** Loaded once for all that the challenge page shows of the versions. */
export const VersionListContext = createContext<ReturnType<
  typeof useVersionList
> | null>(null)

export function useChallengeVersions() {
  const list = useContext(VersionListContext)
  if (!list) throw new Error("no VersionListContext above")
  return list
}
