import { cn } from "cn"
import { MaximizeIcon, MinimizeIcon } from "lucide-react"
import { useRef } from "react"

import { MapCanvas } from "@/components/map-canvas"
import { MapControl } from "@/components/map-control"
import { MapZoom } from "@/components/map-zoom"
import { useFullScreen } from "@/hooks/use-full-screen"
import { useMapView } from "@/hooks/use-map-view"
import { usePointing } from "@/hooks/use-pointing"
import { useSteadyLayout } from "@/hooks/use-steady-layout"
import { useText } from "@/i18n/language"
import type { MapDrawing } from "@/map-drawing"

type Props = { challengeId: string; drawing: MapDrawing }

/** The canvas that the drawing moves on, which can cover the screen. */
export function MapFrame({ challengeId, drawing }: Props) {
  const text = useText().findingMap
  const { isPointing, pointing } = usePointing()
  const { drawn, isHeld } = useSteadyLayout(drawing, isPointing)
  const { area, limits, zoom, fit } = useMapView(
    drawn.layout,
    drawn.focus,
    challengeId
  )
  const placeholder = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const { isFull, height, toggle } = useFullScreen(placeholder, button)

  return (
    <div ref={placeholder} style={{ minHeight: height }}>
      <div
        className={cn(
          "flex flex-col gap-2",
          isFull &&
            "fixed top-0 left-0 z-45 h-dvh w-full bg-background pt-[max(--spacing(2),env(safe-area-inset-top))] pr-[max(--spacing(2),env(safe-area-inset-right))] pb-[max(--spacing(2),env(safe-area-inset-bottom))] pl-[max(--spacing(2),env(safe-area-inset-left))]"
        )}
      >
        <div
          ref={area}
          {...pointing}
          className={cn(
            "relative",
            // On a phone the page keeps room to scroll past, as a finger on the canvas moves the map.
            isFull
              ? "min-h-0 flex-1"
              : "h-[60svh] min-h-64 [@media(width>=48rem)_and_(height>=32rem)]:h-[calc(100svh-10rem)]"
          )}
        >
          {/* biome-ignore lint/a11y/useSemanticElements: a fieldset is for form controls */}
          <div
            data-canvas
            role="group"
            aria-label={text.name}
            // biome-ignore lint/a11y/noNoninteractiveTabindex: the arrow keys move it
            tabIndex={0}
            // Clipped, not hidden: the browser would scroll a hidden one to what has the focus.
            className="size-full cursor-grab touch-none select-none overflow-clip rounded-md border outline-none [-webkit-touch-callout:none] focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing"
          >
            <div className="w-max origin-top-left">
              <MapCanvas drawing={drawn} />
            </div>
          </div>
          <div className="absolute right-2 bottom-2 flex gap-1 floating-card rounded-lg border p-0.5 dark:floating-background">
            <MapZoom {...limits} onZoom={zoom} onFit={fit} />
            <MapControl
              ref={button}
              label={isFull ? text.leaveFullScreen : text.fullScreen}
              onClick={toggle}
            >
              {isFull ? <MinimizeIcon /> : <MaximizeIcon />}
            </MapControl>
          </div>
        </div>
        {/* Below the canvas, where a change of its height moves nothing on it. */}
        <p role="status" className="text-muted-foreground text-xs">
          {isHeld ? text.held : text.arrows}
        </p>
      </div>
    </div>
  )
}
