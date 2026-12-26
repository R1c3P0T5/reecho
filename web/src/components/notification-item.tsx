import { cn } from "cn"
import {
  type MouseEvent,
  type RefCallback,
  useCallback,
  useId,
  useRef,
} from "react"
import { Link } from "react-router"

import { actorName } from "@/actors"
import type { UserNotification } from "@/api"
import { ActorAvatar } from "@/components/actor-avatar"
import { MarkReadButton } from "@/components/mark-read-button"
import { NotificationSummary } from "@/components/notification-summary"
import { TimeSince } from "@/components/time-since"
import { UntrustedText } from "@/components/untrusted-text"
import { useText } from "@/i18n/language"
import { notificationPath } from "@/notification-path"

type Props = {
  ref?: RefCallback<HTMLElement>
  notification: UserNotification
  isRead: boolean
  /** Whether the team or competition is needed to tell it apart. */
  showsTeam: boolean
  showsCompetition: boolean
  onRead: () => void
  onLeave?: () => void
}

const row =
  "flex min-w-0 gap-2 rounded-md p-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"

/** A link to what it tells about, where there is a page to open, beside the button that only marks it read. */
export function NotificationItem(props: Props) {
  const { ref, notification, isRead, onRead, onLeave } = props
  const path = notificationPath(notification)
  const titleId = useId()
  const element = useRef<HTMLElement | null>(null)
  const setElement = useCallback(
    (node: HTMLElement | null) => {
      element.current = node
      ref?.(node)
    },
    [ref]
  )
  const content = <NotificationContent {...props} titleId={titleId} />

  function follow(event: MouseEvent) {
    if (!isRead) onRead()
    // With a modifier, the browser opens it elsewhere, and the list stays.
    const { ctrlKey, metaKey, shiftKey } = event
    if (!ctrlKey && !metaKey && !shiftKey) onLeave?.()
  }

  return (
    // The button lies over the row, as it cannot be inside the link.
    <div
      className={cn(
        "group/row relative rounded-md",
        path && "hover:bg-secondary"
      )}
    >
      {path ? (
        <Link
          ref={setElement}
          to={path}
          onClick={follow}
          // The middle button gives no click.
          onAuxClick={(event) => {
            if (event.button === 1 && !isRead) onRead()
          }}
          className={cn(row, "cursor-pointer")}
        >
          {content}
        </Link>
      ) : (
        <div ref={setElement} tabIndex={-1} className={row}>
          {content}
        </div>
      )}
      {!isRead && (
        // Below the time. Its mark ends where the time does.
        <div className="absolute top-7 right-0.5 max-md:top-5 max-md:right-0 pointer-coarse:top-5 pointer-coarse:right-0">
          <MarkReadButton
            describedBy={titleId}
            onMarkRead={onRead}
            elementToFocus={() => element.current}
          />
        </div>
      )}
    </div>
  )
}

function NotificationContent({
  notification,
  isRead,
  showsTeam,
  showsCompetition,
  titleId,
}: Props & { titleId: string }) {
  const text = useText()
  const { event, challenge, competition, team, excerpt, note } = notification
  const headline =
    event.type === "announcement_added" ? event.data.headline : undefined
  // Without a challenge or a headline, the competition is what it is about.
  const title = challenge?.name ?? headline ?? competition?.name ?? team.name
  const place = [
    challenge?.deleted && text.notifications.deletedChallenge,
    (showsCompetition || headline) && competition?.name,
    showsTeam && team.name,
  ].filter((part) => typeof part === "string" && part !== title) as string[]
  // Shown on two lines at most, where a line break would cut the first one short.
  const detail = (excerpt ?? note)?.replace(/\s+/g, " ").trim()
  return (
    <>
      <span className="-my-0.5 flex size-6 shrink-0">
        <ActorAvatar
          actor={event.actor}
          className={
            event.actor.system
              ? "size-6 rounded-full border p-1"
              : "size-6 text-xs [&>svg]:size-3.5"
          }
        />
      </span>
      <span
        className={cn(
          "flex min-w-0 flex-1 flex-col gap-1",
          isRead && "text-muted-foreground"
        )}
      >
        <span className="flex items-baseline gap-3">
          <span className="wrap-anywhere min-w-0 flex-1">
            {!isRead && (
              <span className="sr-only">{text.notifications.unread} </span>
            )}
            <span id={titleId} className={cn(!isRead && "font-semibold")}>
              <UntrustedText>{title}</UntrustedText>
            </span>
            {place.map((part, index) => (
              <span
                // biome-ignore lint/suspicious/noArrayIndexKey: names can be equal
                key={index}
                className="supporting-text text-muted-foreground"
              >
                {" · "}
                <UntrustedText>{part}</UntrustedText>
              </span>
            ))}
          </span>
          {/* At least as wide as the button below it. */}
          <span className="min-w-7 shrink-0 text-right supporting-text text-muted-foreground max-md:min-w-10 pointer-coarse:min-w-10">
            <TimeSince time={event.at} phrase={text.ago} />
          </span>
        </span>
        <span
          className={cn(
            "wrap-anywhere",
            // Clear of the button.
            !isRead && "pr-6 max-md:pr-8 pointer-coarse:pr-8"
          )}
        >
          <UntrustedText>{actorName(event.actor)}</UntrustedText>{" "}
          <NotificationSummary notification={notification} />
        </span>
        {detail && (
          <span className="wrap-anywhere line-clamp-2 supporting-text text-muted-foreground">
            <UntrustedText>{detail}</UntrustedText>
          </span>
        )}
      </span>
    </>
  )
}
