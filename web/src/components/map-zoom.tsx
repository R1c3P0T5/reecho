import { ZoomInIcon, ZoomOutIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { useText } from "@/i18n/language"
import { type MapLevel, mapLevels } from "@/map-drawing"

type Props = {
  level: MapLevel
  /** Whether "Fit" would change nothing. */
  isFitted: boolean
  onChoose: (choice: MapLevel | "fit") => void
}

/** How much of each node the map shows. */
export function MapZoom({ level, isFitted, onChoose }: Props) {
  const text = useText().findingMap
  const at = mapLevels.indexOf(level)
  return (
    <div className="flex items-center gap-1">
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={text.showLess}
        disabled={at === 0}
        focusableWhenDisabled
        onClick={() => onChoose(mapLevels[at - 1])}
      >
        <ZoomOutIcon />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={text.showMore}
        disabled={at === mapLevels.length - 1}
        focusableWhenDisabled
        onClick={() => onChoose(mapLevels[at + 1])}
      >
        <ZoomInIcon />
      </Button>
      <Button
        variant="ghost"
        size="sm"
        disabled={isFitted}
        focusableWhenDisabled
        onClick={() => onChoose("fit")}
      >
        {text.fit}
      </Button>
    </div>
  )
}
