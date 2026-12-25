import { getWriteupVersions } from "@/api"
import { useVersionPages } from "@/hooks/use-version-pages"

export const loadNewestVersions = (challengeId: string) =>
  getWriteupVersions(challengeId)

/** The versions of a writeup, which grow with every new `latest` one. */
export const useWriteupVersions = (challengeId: string, latest: number) =>
  useVersionPages(loadNewestVersions, getWriteupVersions, challengeId, latest)
