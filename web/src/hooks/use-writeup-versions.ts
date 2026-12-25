import { useEffect, useState } from "react"

import {
  getWriteupVersions,
  type RequestError,
  type WriteupVersionPage,
} from "@/api"
import type { Loaded } from "@/loaded"
import { withNewestVersions } from "@/writeup-version-pages"

export const loadNewestVersions = (challengeId: string) =>
  getWriteupVersions(challengeId)

/** The versions of a writeup, which grow with every new `latest` one. */
export function useWriteupVersions(challengeId: string, latest: number) {
  const [loaded, setLoaded] = useState<Loaded<WriteupVersionPage>>({
    state: "loading",
  })
  const [attempt, setAttempt] = useState(0)
  const [failure, setFailure] = useState<RequestError>()
  const [pending, setPending] = useState(false)

  // biome-ignore lint/correctness/useExhaustiveDependencies: every new version and retry asks again
  useEffect(() => {
    loadNewestVersions(challengeId).then(
      (newest) =>
        setLoaded((current) => ({
          state: "loaded",
          value:
            current.state === "loaded"
              ? withNewestVersions(current.value, newest)
              : newest,
        })),
      (error) =>
        setLoaded((current) =>
          current.state === "loaded"
            ? current
            : { state: "failed", failure: error }
        )
    )
  }, [challengeId, latest, attempt])

  function retry() {
    setLoaded({ state: "loading" })
    setAttempt(attempt + 1)
  }

  /** Gives the number of the first of the versions that it adds. */
  async function loadOlder() {
    if (loaded.state !== "loaded" || pending) return
    const last = loaded.value.versions.at(-1)
    if (!last) return
    setPending(true)
    setFailure(undefined)
    try {
      const older = await getWriteupVersions(challengeId, last.version)
      setLoaded((current) =>
        current.state === "loaded"
          ? {
              state: "loaded",
              value: {
                versions: [...current.value.versions, ...older.versions],
                more: older.more,
              },
            }
          : current
      )
      return older.versions[0]?.version
    } catch (error) {
      setFailure(error as RequestError)
    } finally {
      setPending(false)
    }
  }

  return { loaded, retry, loadOlder, pending, failure }
}
