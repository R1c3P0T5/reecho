import { ZoomInIcon, ZoomOutIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { useText } from "@/i18n/language"
import { levelBeside, type MapLevel } from "@/map-drawing"

type Props = {
  level: MapLevel
  /** Whether "Fit" would change nothing. */
  isFitted: boolean
  onChoose: (choice: MapLevel | "fit") => void
}

/** How much of each node the map shows. */
export function MapZoom({ level, isFitted, onChoose }: Props) {
  const text = useText().findingMap
  const less = levelBeside(level, -1)
  const more = levelBeside(level, 1)
  return (
    <div className="flex items-center gap-1">
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={text.showLess}
        disabled={!less}
        focusableWhenDisabled
        onClick={() => less && onChoose(less)}
      >
        <ZoomOutIcon />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={text.showMore}
        disabled={!more}
        focusableWhenDisabled
        onClick={() => more && onChoose(more)}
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
