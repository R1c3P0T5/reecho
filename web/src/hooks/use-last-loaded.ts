import { useState } from "react"

import type { Loaded } from "@/hooks/use-loaded"

/** Gives the last value in place of a later failure, so that what someone reads or types stays on the page. */
export function useLastLoaded<Value>(loaded: Loaded<Value>): Loaded<Value> {
  const [last, setLast] = useState<{ value: Value }>()
  if (loaded.state === "loaded" && loaded.value !== last?.value) {
    setLast({ value: loaded.value })
  }
  return loaded.state === "failed" && last
    ? { state: "loaded", value: last.value }
    : loaded
}
