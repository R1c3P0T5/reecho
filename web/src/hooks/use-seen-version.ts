import { useEffect, useState } from "react"

import type { FullChallenge } from "@/api"
import { useViewer } from "@/hooks/use-viewer"
import {
  seenVersion,
  seenVersionKey,
  storedVersion,
  storeSeenVersion,
} from "@/seen-version"

export function useSeenVersion({ id, version }: FullChallenge) {
  const key = seenVersionKey(useViewer().id, id)
  const [first] = useState(() => seenVersion(key, version))
  const [seen, setSeen] = useState(first)

  useEffect(() => storeSeenVersion(key, first), [key, first])

  function markSeen(last: number) {
    setSeen(last)
    // Another tab can have seen more than this one.
    storeSeenVersion(key, Math.max(storedVersion(key), last))
  }

  return { seen, markSeen }
}
