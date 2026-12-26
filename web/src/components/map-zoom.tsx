import { ZoomInIcon, ZoomOutIcon } from "lucide-react"

import { MapControl } from "@/components/map-control"
import { Button } from "@/components/ui/button"
import { useText } from "@/i18n/language"
import type { MapLimits } from "@/map-viewer"

type Props = MapLimits & {
  onZoom: (by: 1 | -1) => void
  onFit: () => void
}

/** The scale of the map. */
export function MapZoom({
  canZoomIn,
  canZoomOut,
  isFitted,
  onZoom,
  onFit,
}: Props) {
  const text = useText().findingMap
  return (
    <>
      <MapControl
        label={text.zoomOut}
        disabled={!canZoomOut}
        onClick={() => onZoom(-1)}
      >
        <ZoomOutIcon />
      </MapControl>
      <MapControl
        label={text.zoomIn}
        disabled={!canZoomIn}
        onClick={() => onZoom(1)}
      >
        <ZoomInIcon />
      </MapControl>
      <Button
        variant="ghost"
        size="sm"
        className="max-md:h-10 pointer-coarse:h-10"
        disabled={isFitted}
        focusableWhenDisabled
        onClick={onFit}
      >
        {text.fit}
      </Button>
    </>
  )
}
