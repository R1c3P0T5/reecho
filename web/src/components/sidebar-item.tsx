import type { LucideIcon } from "lucide-react"
import { type ComponentProps, useRef } from "react"

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { UntrustedText } from "@/components/untrusted-text"

type Props = {
  Icon: LucideIcon
  label: string
  /** The link or button that the item is. */
  render: ComponentProps<typeof TooltipTrigger>["render"]
}

export function SidebarItem({ Icon, label, render }: Props) {
  const labelElement = useRef<HTMLSpanElement>(null)

  function isLabelCutOff() {
    const { scrollWidth = 0, clientWidth = 0 } = labelElement.current ?? {}
    return scrollWidth > clientWidth
  }

  return (
    <Tooltip
      onOpenChange={(open, details) => {
        if (open && !isLabelCutOff()) details.cancel()
      }}
    >
      <TooltipTrigger
        render={render}
        className="flex h-9 w-full items-center gap-3 overflow-hidden rounded-md px-2.5 text-left text-muted-foreground outline-none hover:bg-secondary hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset aria-expanded:bg-secondary aria-expanded:text-foreground aria-[current]:bg-secondary aria-[current]:font-medium aria-[current]:text-foreground max-md:min-h-10"
      >
        <Icon className="size-4 shrink-0" />
        {/* Transparent, not hidden: screen readers still read it. */}
        <span
          ref={labelElement}
          className="sidebar-open:opacity-100 truncate opacity-0 transition-opacity motion-reduce:transition-none"
        >
          <UntrustedText>{label}</UntrustedText>
        </span>
      </TooltipTrigger>
      <TooltipContent side="right" className="wrap-anywhere text-sm">
        <UntrustedText>{label}</UntrustedText>
      </TooltipContent>
    </Tooltip>
  )
}
