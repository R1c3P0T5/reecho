import { MarkAllReadButton } from "@/components/mark-all-read-button"
import { NotificationList } from "@/components/notification-list"
import { useHeldPage } from "@/hooks/use-held-page"
import { useNotifications } from "@/hooks/use-notifications"
import { useText } from "@/i18n/language"

/** The content of the popover beside the sidebar. */
export function NotificationPanel({ onLeave }: { onLeave: () => void }) {
  const text = useText().notifications
  const feed = useNotifications()
  const { held, holdProps } = useHeldPage(feed.loaded)
  return (
    <div className="flex min-h-0 flex-col" {...holdProps}>
      <div className="flex min-h-12 shrink-0 flex-wrap items-center justify-between gap-x-4 border-b py-2 pr-2 pl-4">
        <h2 className="font-semibold">{text.title}</h2>
        <MarkAllReadButton
          shown={
            held ??
            (feed.loaded.state === "loaded" ? feed.loaded.value : undefined)
          }
        />
      </div>
      <div className="min-h-0 overflow-y-auto p-2">
        <NotificationList source={feed} held={held} onLeave={onLeave} />
      </div>
    </div>
  )
}
