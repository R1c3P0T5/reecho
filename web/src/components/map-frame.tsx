import { useRef } from "react"

import { MapCanvas } from "@/components/map-canvas"
import { useDragScroll } from "@/hooks/use-drag-scroll"
import { useOverflow } from "@/hooks/use-overflow"
import { useText } from "@/i18n/language"
import type { MapDrawing } from "@/map-drawing"

/** Scrolls a drawing that is larger than the room for it. */
export function MapFrame({ drawing }: { drawing: MapDrawing }) {
  const text = useText().findingMap
  const frame = useRef<HTMLDivElement>(null)
  const isTooWide = useOverflow(frame, "width")
  const isTooHigh = useOverflow(frame, "height")
  const scrolls = isTooWide || isTooHigh
  const dragScroll = useDragScroll()

  return (
    <>
      <div
        ref={frame}
        {...(scrolls && dragScroll)}
        data-scrolls={scrolls || undefined}
        {...(scrolls && {
          role: "group",
          "aria-label": text.name,
          // The keyboard scrolls it.
          tabIndex: 0,
        })}
        className="max-h-[36rem] overflow-auto rounded-md p-1 outline-none focus-visible:ring-2 focus-visible:ring-ring data-scrolls:cursor-grab data-scrolls:select-none data-scrolls:active:cursor-grabbing"
      >
        <MapCanvas drawing={drawing} />
      </div>
      <p className="text-muted-foreground text-xs">{text.arrows}</p>
    </>
  )
}
