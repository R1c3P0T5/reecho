import { useEffect } from "react"

import { MarkAllReadButton } from "@/components/mark-all-read-button"
import { NotificationList } from "@/components/notification-list"
import { PageHeading } from "@/components/page-heading"
import { useHeldPage } from "@/hooks/use-held-page"
import { useNotifications } from "@/hooks/use-notifications"
import { useText } from "@/i18n/language"

/** The list on a page of its own, which a phone opens. */
export function NotificationsPage() {
  const text = useText().notifications
  const { refresh } = useNotifications()
  const { held, holdProps } = useHeldPage()
  useEffect(() => {
    refresh()
  }, [refresh])
  return (
    <div className="page-main">
      <div className="flex flex-col gap-4" {...holdProps}>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <PageHeading>{text.title}</PageHeading>
          <MarkAllReadButton held={held} />
        </div>
        <div className="-mx-2">
          <NotificationList held={held} />
        </div>
      </div>
    </div>
  )
}
