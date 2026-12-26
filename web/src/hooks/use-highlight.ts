import { useEffect, useState } from "react"

import type { CodeLanguage } from "@/code-language"
import {
  type ColoredRange,
  cachedRanges,
  highlightKey,
  requestRanges,
} from "@/highlight"

/** The parts of the code to color, or undefined while it is plain. */
export function useHighlight(code: string, language?: CodeLanguage) {
  const key = highlightKey(code, language)
  const [colored, setColored] = useState<{
    key: string
    ranges: ColoredRange[]
  }>()
  useEffect(() => {
    if (key === undefined || !language) return
    return requestRanges(key, { code, language }, (ranges) =>
      setColored({ key, ranges })
    )
  }, [key, code, language])
  if (key === undefined) return
  return colored?.key === key ? colored.ranges : cachedRanges(key)
}
