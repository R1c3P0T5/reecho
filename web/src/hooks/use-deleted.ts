import { useEffect, useState } from "react"

import type { DeletedItem } from "@/api"

/** Asks again when what can be deleted changes. A failure keeps the last list. */
export function useDeleted(
  load: () => Promise<DeletedItem[]>,
  present: unknown
) {
  const [deleted, setDeleted] = useState<DeletedItem[]>([])
  // biome-ignore lint/correctness/useExhaustiveDependencies: a deletion and a restore change what is present
  useEffect(() => {
    let isCurrent = true
    load().then(
      (loaded) => {
        if (isCurrent) setDeleted(loaded)
      },
      () => {}
    )
    return () => {
      isCurrent = false
    }
  }, [present])
  return deleted
}
