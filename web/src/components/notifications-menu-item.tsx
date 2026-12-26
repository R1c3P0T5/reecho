import { BellIcon } from "lucide-react"
import { NavLink, useMatch } from "react-router"

import { SidebarItem } from "@/components/sidebar-item"
import { useNotifications } from "@/hooks/use-notifications"
import { useText } from "@/i18n/language"

/** The entry in the menu of a phone. */
export function NotificationsMenuItem({
  onOpenPanel,
}: {
  onOpenPanel: () => void
}) {
  const text = useText().notifications
  const { unread } = useNotifications()
  const isOnNotificationsPage = useMatch("/notifications") !== null
  const label = unread ? text.withUnread(unread) : text.title
  return (
    <SidebarItem
      icon={<BellIcon />}
      label={text.title}
      unread={unread}
      render={
        isOnNotificationsPage ? (
          <NavLink to="/notifications" aria-label={label} />
        ) : (
          <button
            type="button"
            aria-haspopup="dialog"
            aria-label={label}
            onClick={onOpenPanel}
          />
        )
      }
    />
  )
}
