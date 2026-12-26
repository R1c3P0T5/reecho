import type { RefObject } from "react"

import { MapCanvas } from "@/components/map-canvas"
import { useDragScroll } from "@/hooks/use-drag-scroll"
import { useOverflow } from "@/hooks/use-overflow"
import { usePinchSteps } from "@/hooks/use-pinch-steps"
import { usePointing } from "@/hooks/use-pointing"
import { useSteadyLayout } from "@/hooks/use-steady-layout"
import { useText } from "@/i18n/language"
import type { MapDrawing } from "@/map-drawing"
import type { Position } from "@/pointer-drag"

type Props = {
  drawing: MapDrawing
  /** The element that scrolls. */
  ref: RefObject<HTMLDivElement | null>
  /** A pinch on the map asks to show more of each node, or with -1 less. */
  onPinch: (by: 1 | -1, at: Position) => void
}

/** Scrolls the drawing, which stays still under the pointer. */
export function MapFrame({ drawing, ref: frame, onPinch }: Props) {
  const text = useText().findingMap
  const { isPointing, pointing } = usePointing()
  const { drawn, isHeld } = useSteadyLayout(drawing, isPointing)
  const isTooWide = useOverflow(frame, "width")
  const isTooHigh = useOverflow(frame, "height")
  const scrolls = isTooWide || isTooHigh
  const dragScroll = useDragScroll()
  usePinchSteps(frame, onPinch)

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
        className="max-h-[36rem] touch-pan-x touch-pan-y overflow-auto rounded-md p-1 outline-none focus-visible:ring-2 focus-visible:ring-ring data-scrolls:cursor-grab data-scrolls:select-none data-scrolls:active:cursor-grabbing"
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
