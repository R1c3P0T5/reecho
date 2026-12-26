import { useEffect } from "react"

import type { NotificationFilter } from "@/api"
import { MarkAllReadButton } from "@/components/mark-all-read-button"
import { NotificationFilters } from "@/components/notification-filters"
import { NotificationList } from "@/components/notification-list"
import { PageHeading } from "@/components/page-heading"
import { useFilteredNotifications } from "@/hooks/use-filtered-notifications"
import { useHeldPage } from "@/hooks/use-held-page"
import { useNotificationFilter } from "@/hooks/use-notification-filter"
import { useNotifications } from "@/hooks/use-notifications"
import { useText } from "@/i18n/language"

/** The whole list on a page of its own, with filters. */
export function NotificationsPage() {
  const text = useText().notifications
  const [filter, showFilter] = useNotificationFilter()
  const feed = useNotifications()
  const filtered = useFilteredNotifications(filter)
  const source = filter ? filtered : feed
  const { held, holdProps } = useHeldPage(source.loaded, filter)
  const { refresh, forgetHistory } = feed
  // Chosen anew, a filtered list starts over. Only Back returns to what it had.
  function choose(next?: NotificationFilter) {
    if (next) forgetHistory(next)
    showFilter(next)
  }
  useEffect(() => {
    refresh()
  }, [refresh])
  return (
    <div className="page-main">
      <div className="flex flex-col gap-4" {...holdProps}>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-4">
          <PageHeading>{text.title}</PageHeading>
          {/* It marks everything up to the newest one, not only the mentions. */}
          {filter !== "mentions" && (
            <MarkAllReadButton
              // Its text ends where the times do. The row stays as high as the heading.
              className="-my-0.5 max-md:-my-1.5 -mr-2.75"
              shown={
                held ??
                (source.loaded.state === "loaded"
                  ? source.loaded.value
                  : undefined)
              }
            />
          )}
        </div>
        <NotificationFilters shown={filter} onShow={choose} />
        <div className="-mx-2">
          {/* The new key forgets what was loading for another filter. */}
          <NotificationList key={filter ?? "all"} source={source} held={held} />
        </div>
      </div>
    </div>
  )
}
