import { useEffect, useState } from "react"

import type { RequestError } from "@/api"
import { useFirstAnswer } from "@/hooks/use-page-answers"
import { type VersionPage, withNewestVersions } from "@/version-pages"

/** The versions of a text, which grow with every new `latest` one. Both loaders must be the same on every render. */
export function useVersionPages<Version extends { version: number }>(
  loadNewest: (id: string) => Promise<VersionPage<Version>>,
  getOlder: (id: string, before: number) => Promise<VersionPage<Version>>,
  id: string,
  /** Null while there is nothing to list. */
  latest: number | null
) {
  const [loaded, setLoaded] = useFirstAnswer(loadNewest, id)
  const [first] = useState(loaded)
  const [attempt, setAttempt] = useState(0)
  const [failure, setFailure] = useState<RequestError>()
  const [pending, setPending] = useState(false)

  // biome-ignore lint/correctness/useExhaustiveDependencies: every new version and retry asks again
  useEffect(() => {
    const isHeld =
      attempt === 0 &&
      first.state === "loaded" &&
      (first.value.versions[0]?.version ?? 0) === latest
    if (isHeld || latest === null) return
    loadNewest(id).then(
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
  }, [loadNewest, id, latest, attempt])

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
      const older = await getOlder(id, last.version)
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
