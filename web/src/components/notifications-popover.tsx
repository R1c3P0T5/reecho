import { BellIcon } from "lucide-react"
import { useRef, useState } from "react"
import { useLocation } from "react-router"

import { NotificationPanel } from "@/components/notification-panel"
import { SidebarItem } from "@/components/sidebar-item"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { useNotifications } from "@/hooks/use-notifications"
import { useText } from "@/i18n/language"

/** The sidebar entry, which opens the list beside it, so that the page stays. */
export function NotificationsPopover() {
  const text = useText().notifications
  const { unread, refresh } = useNotifications()
  const { key, pathname } = useLocation()
  // Keyed by location, so that every navigation closes it.
  const [openAt, setOpenAt] = useState<string>()
  const panel = useRef<HTMLDivElement>(null)
  /** Set while it closes because a notification leads away. */
  const isLeaving = useRef(false)

  return (
    <Popover
      open={openAt === key}
      onOpenChange={(open) => {
        setOpenAt(open ? key : undefined)
        if (!open) return
        isLeaving.current = false
        refresh()
      }}
    >
      <SidebarItem
        icon={<BellIcon />}
        label={text.title}
        unread={unread}
        render={
          <PopoverTrigger
            aria-label={unread ? text.withUnread(unread) : text.title}
            aria-current={pathname === "/notifications" ? "page" : undefined}
          />
        }
      />
      <PopoverContent
        ref={panel}
        side="right"
        align="start"
        sideOffset={12}
        aria-label={text.title}
        // The first button would mark all as read on Enter.
        initialFocus={panel}
        // The page that a notification opens places the focus itself.
        finalFocus={() => !isLeaving.current}
        className="max-h-[min(var(--available-height),40rem)] w-96 gap-0 overflow-hidden p-0 data-anchor-hidden:hidden"
      >
        <NotificationPanel
          onLeave={() => {
            isLeaving.current = true
            setOpenAt(undefined)
          }}
        />
      </PopoverContent>
    </Popover>
  )
}
