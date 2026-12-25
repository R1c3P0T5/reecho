import { cn } from "cn"
import type { LucideIcon } from "lucide-react"
import { type ComponentProps, useRef } from "react"

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { UnreadBadge } from "@/components/unread-badge"
import { UntrustedText } from "@/components/untrusted-text"

type Props = {
  Icon: LucideIcon
  /** The color of the icon, where it has one of its own. */
  iconColor?: string
  label: string
  /** What waits behind the item. It shows in a collapsed sidebar too, and `label` or `render` must name it. */
  unread?: number
  /** A second line. */
  detail?: string
  /** The link or button that the item is. */
  render: ComponentProps<typeof TooltipTrigger>["render"]
}

export function SidebarItem({
  Icon,
  iconColor,
  label,
  unread = 0,
  detail,
  render,
}: Props) {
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
        className={cn(
          "relative flex min-h-9 w-full shrink-0 items-center gap-3 overflow-hidden rounded-md px-2.5 text-left text-muted-foreground outline-none hover:bg-secondary hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset aria-expanded:bg-secondary aria-expanded:text-foreground aria-[current]:bg-secondary aria-[current]:font-medium aria-[current]:text-foreground max-md:min-h-10",
          detail && "py-1"
        )}
      >
        <Icon className={cn("size-4 shrink-0", iconColor)} />
        {/* Transparent, not hidden: screen readers still read it. */}
        <span className="sidebar-open:opacity-100 flex min-w-0 flex-col opacity-0 transition-opacity motion-reduce:transition-none">
          <span ref={labelElement} className="truncate">
            <UntrustedText>{label}</UntrustedText>
          </span>
          {detail && (
            <span className="truncate font-normal text-muted-foreground text-xs">
              <UntrustedText>{detail}</UntrustedText>
            </span>
          )}
        </span>
        {unread > 0 && (
          <UnreadBadge
            count={unread}
            className="sidebar-open:static absolute top-0 right-0 sidebar-open:ml-auto"
          />
        )}
      </TooltipTrigger>
      <TooltipContent side="right" className="wrap-anywhere text-sm">
        <UntrustedText>{label}</UntrustedText>
      </TooltipContent>
    </Tooltip>
  )
}
