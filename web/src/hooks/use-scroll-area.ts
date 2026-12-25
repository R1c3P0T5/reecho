import type { RefObject } from "react"

import { useOverflow } from "@/hooks/use-overflow"

/** Makes an area a named tab stop while it scrolls, for the keyboard. */
export function useScrollArea(
  area: RefObject<HTMLElement | null>,
  name: string
) {
  const isTooWide = useOverflow(area, "width")
  const isTooHigh = useOverflow(area, "height")
  if (!isTooWide && !isTooHigh) return
  return { role: "group", "aria-label": name, tabIndex: 0 } as const
}
