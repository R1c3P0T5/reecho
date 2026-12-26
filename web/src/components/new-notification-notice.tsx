import { Link, useMatch } from "react-router"

import { actorName } from "@/actors"
import { isAnnounced } from "@/announced-events"
import type { UserNotification } from "@/api"
import { ButtonLink } from "@/components/button-link"
import { ExpiringNoticeCard } from "@/components/expiring-notice-card"
import { NoticeStatus } from "@/components/notice-status"
import { NotificationSummary } from "@/components/notification-summary"
import { UntrustedText } from "@/components/untrusted-text"
import { useArrivedNotifications } from "@/hooks/use-arrived-notifications"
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
            isAnnounced(notification) &&
            !isRead(notification) &&
            notification.challenge?.id !== shown
        )
      : []
  const [newest] = unread
  return (
    <NoticeStatus>
      {newest && (
        <ExpiringNoticeCard
          restartKey={newest.number}
          onDismiss={clear}
          elementToFocus={() => document.querySelector<HTMLElement>("h1")}
        >
          <Announcement newest={newest} othersCount={unread.length - 1} />
        </ExpiringNoticeCard>
      )}
    </NoticeStatus>
  )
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
