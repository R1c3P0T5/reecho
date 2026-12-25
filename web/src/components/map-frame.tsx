import { useRef } from "react"

import { MapCanvas } from "@/components/map-canvas"
import { useDragScroll } from "@/hooks/use-drag-scroll"
import { useOverflow } from "@/hooks/use-overflow"
import { usePointing } from "@/hooks/use-pointing"
import { useScrollToLinked } from "@/hooks/use-scroll-to-linked"
import { useSteadyLayout } from "@/hooks/use-steady-layout"
import { useText } from "@/i18n/language"
import type { MapDrawing } from "@/map-drawing"

/** Scrolls the drawing, which stays still under the pointer. */
export function MapFrame({ drawing }: { drawing: MapDrawing }) {
  const text = useText().findingMap
  const { isPointing, pointing } = usePointing()
  const { drawn, isHeld } = useSteadyLayout(drawing, isPointing)
  const frame = useRef<HTMLDivElement>(null)
  const isTooWide = useOverflow(frame, "width")
  const isTooHigh = useOverflow(frame, "height")
  const scrolls = isTooWide || isTooHigh
  const dragScroll = useDragScroll()
  useScrollToLinked(frame)

  return (
    <>
      <div
        ref={frame}
        {...(scrolls && dragScroll)}
        {...pointing}
        data-scrolls={scrolls || undefined}
        {...(scrolls && {
          role: "group",
          "aria-label": text.name,
          // The keyboard scrolls it.
          tabIndex: 0,
        })}
        className="max-h-[36rem] overflow-auto rounded-md p-1 outline-none focus-visible:ring-2 focus-visible:ring-ring data-scrolls:cursor-grab data-scrolls:select-none data-scrolls:active:cursor-grabbing"
      >
        <MapCanvas drawing={drawn} />
      </div>
      {/* Below the map, where a change of its height moves nothing on it. */}
      <p role="status" className="text-muted-foreground text-xs">
        {isHeld ? text.held : text.arrows}
      </p>
    </>
  )
}
