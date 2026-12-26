import { useCallback, useLayoutEffect, useState } from "react"

import type { Layout } from "@/map-layout"
import { createMapViewer, type MapLimits } from "@/map-viewer"

/** The movement of the drawing on the canvas that `area` holds. */
export function useMapView(layout: Layout) {
  const [limits, setLimits] = useState<MapLimits>({
    canZoomIn: true,
    canZoomOut: true,
    isFitted: true,
  })
  const [viewer] = useState(() => createMapViewer(setLimits))
  const area = useCallback(
    (element: HTMLElement | null) => {
      if (element) return viewer.attach(element)
    },
    [viewer]
  )
  useLayoutEffect(() => viewer.show(layout), [viewer, layout])
  return { area, limits, zoom: viewer.zoom, fit: viewer.fit }
}
