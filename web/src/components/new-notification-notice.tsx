import type { ReactNode } from "react"
import { Link, useMatch } from "react-router"

import { actorName } from "@/actors"
import type { UserNotification } from "@/api"
import { ButtonLink } from "@/components/button-link"
import { NoticeCard } from "@/components/notice-card"
import { NoticePortal } from "@/components/notice-stack"
import { NotificationSummary } from "@/components/notification-summary"
import { UntrustedText } from "@/components/untrusted-text"
import { useArrivedNotifications } from "@/hooks/use-arrived-notifications"
import { useExpiry } from "@/hooks/use-expiry"
import { useNotifications } from "@/hooks/use-notifications"
import { useText } from "@/i18n/language"
import { notificationPath } from "@/notification-path"

/** Announces new mentions and verdicts, in one notice however many there are. */
export function NewNotificationNotice() {
  const { loaded, isRead } = useNotifications()
  const { numbers, clear } = useArrivedNotifications()
  const shown = useMatch("/challenges/:challenge")?.params.challenge
  const unread =
    loaded.state === "loaded"
      ? loaded.value.notifications.filter(
          (notification) =>
            numbers.has(notification.number) &&
            !isRead(notification) &&
            notification.challenge?.id !== shown
        )
      : []
  const [newest] = unread
  return (
    <NoticePortal>
      {/* A screen reader announces only what enters a region it already knows. */}
      <div role="status" className="empty:absolute">
        {newest && (
          <Expiring onExpire={clear} restartKey={numbers}>
            <NoticeCard
              onDismiss={clear}
              elementToFocus={() => document.querySelector<HTMLElement>("h1")}
            >
              <Announcement newest={newest} othersCount={unread.length - 1} />
            </NoticeCard>
          </Expiring>
        )}
      </div>
    </NoticePortal>
  )
}

function Expiring({
  onExpire,
  restartKey,
  children,
}: {
  onExpire: () => void
  restartKey: unknown
  children: ReactNode
}) {
  const holdProps = useExpiry(onExpire, restartKey)
  return <div {...holdProps}>{children}</div>
}

/** Names the challenge, the actor and what they did. Never the text, which can hold a flag. */
function Announcement({
  newest,
  othersCount,
}: {
  newest: UserNotification
  othersCount: number
}) {
  const text = useText().notifications
  const path = notificationPath(newest)
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
      <div className="min-w-0">
        {newest.challenge && (
          <p className="line-clamp-2 font-semibold">
            <UntrustedText>{newest.challenge.name}</UntrustedText>
          </p>
        )}
        <p>
          <UntrustedText>{actorName(newest.event.actor)}</UntrustedText>{" "}
          <NotificationSummary notification={newest} />
        </p>
        {othersCount > 0 && (
          <Link
            to="/notifications"
            className="rounded-sm text-muted-foreground underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            {text.others(othersCount)}
          </Link>
        )}
      </div>
      {path && (
        <ButtonLink to={path} size="sm">
          {text.open}
        </ButtonLink>
      )}
    </div>
  )
}
