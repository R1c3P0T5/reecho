import { useCallback, useLayoutEffect, useState } from "react"

import type { Layout } from "@/map-layout"
import { type ChosenView, createMapViewer, type MapLimits } from "@/map-viewer"

/** By challenge, until the page is reloaded. */
const chosenViews = new Map<string, ChosenView>()

/** The movement of the drawing on the canvas that `area` holds. */
export function useMapView(layout: Layout, focus: string, challengeId: string) {
  const [limits, setLimits] = useState<MapLimits>({
    canZoomIn: true,
    canZoomOut: true,
    isFitted: true,
  })
  const [viewer] = useState(() =>
    createMapViewer(setLimits, chosenViews.get(challengeId), (chosen) =>
      chosenViews.set(challengeId, chosen)
    )
  )
  const area = useCallback(
    (element: HTMLElement | null) => {
      if (element) return viewer.attach(element)
    },
    [viewer]
  )
  useLayoutEffect(() => viewer.show(layout, focus), [viewer, layout, focus])
  return { area, limits, zoom: viewer.zoom, fit: viewer.fit }
}
