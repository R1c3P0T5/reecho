import { BellIcon } from "lucide-react"
import { NavLink } from "react-router"

import { buttonVariants } from "@/components/ui/button"
import { UnreadBadge } from "@/components/unread-badge"
import { useNotifications } from "@/hooks/use-notifications"
import { useText } from "@/i18n/language"

/** Stands in the top bar of a phone, where the sidebar is closed. */
export function NotificationsBell() {
  const text = useText().notifications
  const { unread } = useNotifications()
  return (
    <NavLink
      to="/notifications"
      aria-label={unread ? text.withUnread(unread) : text.title}
      className={`${buttonVariants({ variant: "ghost", size: "icon-lg" })} relative ml-auto size-10 aria-[current]:bg-secondary`}
    >
      <BellIcon />
      {unread > 0 && (
        <UnreadBadge count={unread} className="absolute -top-0.5 -right-1" />
      )}
    </NavLink>
  )
}
