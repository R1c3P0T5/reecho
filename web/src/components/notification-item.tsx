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
import { NotificationMark } from "@/components/notification-mark"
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
  "grid min-w-0 flex-1 grid-cols-[1.25rem_minmax(0,1fr)] gap-x-2 rounded-md px-2 py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"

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
    <div className="flex items-start gap-1">
      {path ? (
        <Link
          ref={setElement}
          to={path}
          onClick={follow}
          // The middle button gives no click.
          onAuxClick={(event) => {
            if (event.button === 1 && !isRead) onRead()
          }}
          className={cn(row, "cursor-pointer hover:bg-secondary")}
        >
          {content}
        </Link>
      ) : (
        <div ref={setElement} tabIndex={-1} className={row}>
          {content}
        </div>
      )}
      {/* Keeps its width once read, so that the times stay in one column. */}
      <div className="flex w-7 shrink-0 justify-center pt-1 max-md:w-10 max-md:pt-0">
        {!isRead && (
          <MarkReadButton
            describedBy={titleId}
            onMarkRead={onRead}
            elementToFocus={() => element.current}
          />
        )}
      </div>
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
      <NotificationMark
        isRead={isRead}
        isMention={event.type === "commented"}
      />
      <span
        className={cn(
          "flex min-w-0 flex-col gap-1",
          isRead && "text-muted-foreground"
        )}
      >
        <span className="flex items-baseline justify-between gap-3">
          <span className="wrap-anywhere min-w-0">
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
          <span className="shrink-0 supporting-text text-muted-foreground">
            <TimeSince time={event.at} phrase={text.ago} />
          </span>
        </span>
        <span className="wrap-anywhere">
          <ActorAvatar
            actor={event.actor}
            className="mr-1.5 align-text-bottom"
          />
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
