import { cn } from "cn"
import { CircleAlertIcon } from "lucide-react"
import { type ComponentProps, type ReactNode, useRef } from "react"

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { UnreadBadge } from "@/components/unread-badge"
import { UntrustedText } from "@/components/untrusted-text"

type Props = {
  /** An icon or a picture of 1rem. */
  icon: ReactNode
  label: string
  /** What waits behind the item. It shows in a collapsed sidebar too, and `label` or `render` must name it. */
  unread?: number
  /** Something behind the item is wrong. As with `unread`, `render` must say so. */
  hasWarning?: boolean
  /** A second line. */
  detail?: string
  /** The keys that do the same, which the tooltip shows. */
  shortcut?: string
  /** The link or button that the item is. */
  render: ComponentProps<typeof TooltipTrigger>["render"]
}

export function SidebarItem({
  icon,
  label,
  unread = 0,
  hasWarning,
  detail,
  shortcut,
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
        if (open && !shortcut && !isLabelCutOff()) details.cancel()
      }}
    >
      <TooltipTrigger
        render={render}
        className={cn(
          "relative flex min-h-9 w-full shrink-0 items-center gap-3 overflow-hidden rounded-md px-2.5 text-left text-muted-foreground outline-none hover:bg-sidebar-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset aria-[haspopup=menu]:aria-expanded:bg-sidebar-accent aria-expanded:text-foreground aria-[current]:bg-sidebar-accent aria-[current]:font-medium aria-[current]:text-foreground max-md:min-h-10",
          detail && "py-1"
        )}
      >
        <span className="flex shrink-0 *:size-4">{icon}</span>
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
        {hasWarning && (
          <CircleAlertIcon
            aria-hidden="true"
            className="sidebar-open:static absolute top-0.5 right-0.5 sidebar-open:ml-auto size-3.5 shrink-0 rounded-full bg-sidebar sidebar-open:bg-transparent text-destructive"
          />
        )}
      </TooltipTrigger>
      <TooltipContent side="right" className="wrap-anywhere text-sm">
        <UntrustedText>{label}</UntrustedText>
        {shortcut && <span>{shortcut}</span>}
      </TooltipContent>
    </Tooltip>
  )
}
