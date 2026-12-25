import type { ReactElement, RefObject } from "react"

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { UntrustedText } from "@/components/untrusted-text"

type Props = {
  category: string
  pill: RefObject<HTMLElement | null>
  /** Whether the pill cuts the name, which is when the tooltip opens. */
  isCut: boolean
  /** What the pointer or the focus opens the tooltip on. */
  children: ReactElement
}

export function CategoryTooltip({ category, pill, isCut, children }: Props) {
  return (
    <Tooltip disabled={!isCut}>
      <TooltipTrigger render={children} />
      <TooltipContent anchor={pill} className="wrap-anywhere">
        <UntrustedText>{category}</UntrustedText>
      </TooltipContent>
    </Tooltip>
  )
}
