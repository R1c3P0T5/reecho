import { cn } from "cn"
import { type ReactNode, useRef } from "react"
import { Link } from "react-router"

import { MarkAllReadButton } from "@/components/mark-all-read-button"
import { NotificationList } from "@/components/notification-list"
import { buttonVariants } from "@/components/ui/button"
import { useHeldPage } from "@/hooks/use-held-page"
import { useNotifications } from "@/hooks/use-notifications"
import { useText } from "@/i18n/language"

/** The content of the popover beside the sidebar and of the sheet on a phone. */
export function NotificationPanel({
  onLeave,
  closeButton,
}: {
  onLeave: () => void
  closeButton?: ReactNode
}) {
  const text = useText().notifications
  const feed = useNotifications()
  const { held, holdProps } = useHeldPage(feed.loaded)
  const viewAll = useRef<HTMLAnchorElement>(null)
  return (
    <div className="flex min-h-0 flex-col" {...holdProps}>
      <div
        className={cn(
          "flex min-h-12 shrink-0 border-b",
          // The close button is taller than the others and stays on the first row.
          closeButton && "min-h-14"
        )}
      >
        <div className="flex flex-1 flex-wrap items-center gap-x-1 px-4 py-2">
          <h2 className="mr-auto font-semibold">{text.title}</h2>
          {feed.unread > 0 && (
            <MarkAllReadButton
              shown={
                held ??
                (feed.loaded.state === "loaded" ? feed.loaded.value : undefined)
              }
              elementToFocus={() => viewAll.current}
            />
          )}
          <Link
            ref={viewAll}
            to="/notifications"
            onClick={({ ctrlKey, metaKey, shiftKey }) => {
              // With a modifier, the browser opens it elsewhere, and the panel stays.
              if (!ctrlKey && !metaKey && !shiftKey) onLeave()
            }}
            className={buttonVariants({
              variant: "ghost",
              size: "sm",
              // Its text ends where the times do.
              className: "-mr-2.75",
            })}
          >
            {text.viewAll}
          </Link>
        </div>
        {closeButton}
      </div>
      {/* A classic scrollbar would push the times out of line with the heading. */}
      <div className="no-scrollbar min-h-0 overflow-y-auto p-2">
        <NotificationList source={feed} held={held} onLeave={onLeave} />
      </div>
    </div>
  )
}
