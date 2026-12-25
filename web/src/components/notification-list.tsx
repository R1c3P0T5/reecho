import type { Competition, NotificationPage, UserNotification } from "@/api"
import { FailureMessage } from "@/components/failure-message"
import { NotificationItem } from "@/components/notification-item"
import { PendingButton } from "@/components/pending-button"
import { RefreshFailure } from "@/components/refresh-failure"
import { WhenLoaded } from "@/components/when-loaded"
import { useCompetitions } from "@/hooks/use-competitions-of-teams"
import { useNotificationHistory } from "@/hooks/use-notification-history"
import { useNotifications } from "@/hooks/use-notifications"
import { useText } from "@/i18n/language"

type Props = {
  /** Called when a notification leads this tab elsewhere. */
  onLeave?: () => void
  /** The page to show instead of the newest one. */
  held?: NotificationPage
}

const focus = (element: HTMLElement | null) => element?.focus()

/** Whether another team of the user has a competition of the same name, as when both play one CTF. */
const needsTeam = (
  { competition, team }: UserNotification,
  competitions: Competition[]
) =>
  competitions.some(
    (other) => other.team !== team.id && other.name === competition?.name
  )

export function NotificationList({ onLeave, held }: Props) {
  const { loaded, retry, refresh, refreshFailure } = useNotifications()
  return (
    <WhenLoaded loaded={loaded} onRetry={retry} className="not-has-[ul]:px-2">
      {(newest) => (
        <>
          {refreshFailure && (
            <div className="px-2 py-2">
              <RefreshFailure failure={refreshFailure} onRetry={refresh} />
            </div>
          )}
          <Notifications newest={held ?? newest} onLeave={onLeave} />
        </>
      )}
    </WhenLoaded>
  )
}

function Notifications({
  newest,
  onLeave,
}: Pick<Props, "onLeave"> & { newest: NotificationPage }) {
  const text = useText()
  const { isRead, markRead } = useNotifications()
  const competitions = useCompetitions()
  const { notifications, more, loadOlder, firstOlder, failure, pending } =
    useNotificationHistory(newest)

  if (notifications.length === 0) {
    return (
      <p className="px-2 py-2 text-pretty text-muted-foreground">
        {text.notifications.empty}
      </p>
    )
  }
  return (
    <>
      <ul className="flex flex-col">
        {notifications.map((notification) => (
          <li key={notification.number}>
            <NotificationItem
              ref={notification.number === firstOlder ? focus : undefined}
              notification={notification}
              isRead={isRead(notification)}
              showsTeam={needsTeam(notification, competitions)}
              showsCompetition={competitions.length > 1}
              // A failure leaves it unread, which the list shows.
              onRead={() => markRead(notification.number).catch(() => {})}
              onLeave={onLeave}
            />
          </li>
        ))}
      </ul>
      {failure && !pending && (
        <div className="px-2 py-2">
          <FailureMessage failure={failure} />
        </div>
      )}
      {more && (
        <PendingButton
          variant="ghost"
          className="self-start"
          label={text.showOlder}
          pendingLabel={text.loading}
          pending={pending}
          onClick={() =>
            loadOlder(notifications[notifications.length - 1].number)
          }
        />
      )}
    </>
  )
}
