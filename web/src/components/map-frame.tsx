import { useRef } from "react"

import { MapCanvas } from "@/components/map-canvas"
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

  return (
    <>
      <div
        ref={frame}
        {...(scrolls && {
          role: "group",
          "aria-label": text.name,
          // The keyboard scrolls it.
          tabIndex: 0,
        })}
        className="max-h-[36rem] overflow-auto rounded-md p-1 outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <MapCanvas drawing={drawing} />
      </div>
      <p className="text-muted-foreground text-xs">{text.arrows}</p>
    </>
  )
}
