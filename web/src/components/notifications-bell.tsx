import { BellIcon, XIcon } from "lucide-react"
import { useEffect, useRef } from "react"
import { NavLink, useMatch } from "react-router"

import { NotificationPanel } from "@/components/notification-panel"
import { Button, buttonVariants } from "@/components/ui/button"
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetTrigger,
} from "@/components/ui/sheet"
import { UnreadBadge } from "@/components/unread-badge"
import { useNotifications } from "@/hooks/use-notifications"
import { useText } from "@/i18n/language"

type Props = {
  panelOpen: boolean
  onPanelOpenChange: (open: boolean) => void
}

const place = "relative ml-auto size-10"

/** Stands in the top bar of a phone, where the sidebar is closed. Opens the list over the page. */
export function NotificationsBell({ panelOpen, onPanelOpenChange }: Props) {
  const text = useText()
  const { unread, refresh } = useNotifications()
  const isOnNotificationsPage = useMatch("/notifications") !== null
  const bell = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  /** Set while it closes because a notification leads away. */
  const isLeaving = useRef(false)
  const label = unread
    ? text.notifications.withUnread(unread)
    : text.notifications.title
  useEffect(() => {
    if (panelOpen) refresh()
  }, [panelOpen, refresh])
  const icon = (
    <>
      <BellIcon />
      {unread > 0 && (
        <UnreadBadge count={unread} className="absolute -top-0.5 -right-1" />
      )}
    </>
  )
  // The page holds the whole list, which a panel would only cover.
  if (isOnNotificationsPage) {
    return (
      <NavLink
        to="/notifications"
        aria-label={label}
        className={`${buttonVariants({ variant: "ghost", size: "icon-lg" })} ${place} aria-[current]:bg-sidebar-accent`}
      >
        {icon}
      </NavLink>
    )
  }
  return (
    <Sheet open={panelOpen} onOpenChange={onPanelOpenChange}>
      <SheetTrigger
        render={
          <Button
            ref={bell}
            variant="ghost"
            size="icon-lg"
            aria-label={label}
            className={place}
          />
        }
      >
        {icon}
      </SheetTrigger>
      <SheetContent
        ref={panel}
        side="bottom"
        showCloseButton={false}
        aria-label={text.notifications.title}
        // The first button would mark all as read on Enter.
        initialFocus={panel}
        // The page that a notification opens places the focus itself.
        finalFocus={() => {
          const leads = isLeaving.current
          isLeaving.current = false
          return leads ? false : bell.current
        }}
        className="max-h-[85dvh] gap-0 rounded-t-xl motion-reduce:transition-none"
      >
        <NotificationPanel
          onLeave={() => {
            isLeaving.current = true
            onPanelOpenChange(false)
          }}
          closeButton={
            <SheetClose
              render={
                <Button
                  variant="ghost"
                  size="icon-lg"
                  aria-label={text.close}
                  className="mt-2 mr-1 size-10"
                />
              }
            >
              <XIcon />
            </SheetClose>
          }
        />
      </SheetContent>
    </Sheet>
  )
}
