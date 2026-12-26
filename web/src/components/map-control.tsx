import type { ComponentProps } from "react"

import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"

type Props = ComponentProps<typeof Button> & { label: string }

/** A button on the canvas that shows only an icon. */
export function MapControl({ label, ...button }: Props) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            className="max-md:size-10 pointer-coarse:size-10"
            aria-label={label}
            focusableWhenDisabled
            {...button}
          />
        }
      />
      <TooltipContent side="top">{label}</TooltipContent>
    </Tooltip>
  )
}
