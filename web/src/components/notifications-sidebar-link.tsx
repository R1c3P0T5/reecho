import { BellIcon } from "lucide-react"
import { NavLink } from "react-router"

import { SidebarItem } from "@/components/sidebar-item"
import { useNotifications } from "@/hooks/use-notifications"
import { useText } from "@/i18n/language"

/** The entry in the menu of a phone, which has no room for a panel beside it. */
export function NotificationsSidebarLink() {
  const text = useText().notifications
  const { unread } = useNotifications()
  return (
    <SidebarItem
      icon={<BellIcon />}
      label={text.title}
      unread={unread}
      render={
        <NavLink
          to="/notifications"
          aria-label={unread ? text.withUnread(unread) : text.title}
        />
      }
    />
  )
}
