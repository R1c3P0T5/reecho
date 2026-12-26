import { Link } from "react-router"

import { MarkAllReadButton } from "@/components/mark-all-read-button"
import { NotificationList } from "@/components/notification-list"
import { buttonVariants } from "@/components/ui/button"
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
      <div className="shrink-0 border-t p-2">
        <Link
          to="/notifications"
          onClick={({ ctrlKey, metaKey, shiftKey }) => {
            // With a modifier, the browser opens it elsewhere, and the panel stays.
            if (!ctrlKey && !metaKey && !shiftKey) onLeave()
          }}
          className={buttonVariants({
            variant: "ghost",
            size: "sm",
            className: "w-full",
          })}
        >
          {text.viewAll}
        </Link>
      </div>
    </div>
  )
}
