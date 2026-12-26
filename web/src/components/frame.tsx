import { type ReactNode, useRef, useState } from "react"
import { useLocation, useNavigation } from "react-router"

import type { User } from "@/api"
import { AccountMenu } from "@/components/account-menu"
import { CurrentPage } from "@/components/current-page"
import { FrontendUpdateNotice } from "@/components/frontend-update-notice"
import { LateFailureNotices } from "@/components/late-failure-notices"
import { LogOutFailure } from "@/components/log-out-failure"
import { NewNotificationNotice } from "@/components/new-notification-notice"
import { NoticePortal, NoticeStack } from "@/components/notice-stack"
import { Sidebar } from "@/components/sidebar"
import { mainContentId, SkipLink } from "@/components/skip-link"
import { SlowNavigation } from "@/components/slow-navigation"
import { TopBar } from "@/components/top-bar"
import { useDesktopNotifications } from "@/hooks/use-desktop-notifications"
import { useLogOut } from "@/hooks/use-log-out"

type Props = {
  user: User
  onLeave: () => void
  navigation: ReactNode
  children: ReactNode
  /** The search of the challenges takes the place of the menu on a phone. */
  isJumping: boolean
}

export function Frame({
  user,
  onLeave,
  navigation,
  children,
  isJumping,
}: Props) {
  const { key } = useLocation()
  const main = useRef<HTMLElement>(null)
  const isNavigating = useNavigation().state !== "idle"
  const [menuOpenAt, setMenuOpenAt] = useState<string>()
  // Forgets it at every navigation, so that Back does not open the menu again.
  if (
    menuOpenAt !== undefined &&
    (menuOpenAt !== key || isNavigating || isJumping)
  ) {
    setMenuOpenAt(undefined)
  }
  const { logOut, failure, dismiss } = useLogOut(onLeave)
  useDesktopNotifications(user.id)

  const accountMenu = (
    <AccountMenu
      user={user}
      onLogOut={() => {
        setMenuOpenAt(undefined)
        logOut()
      }}
    />
  )
  return (
    // A scrollbar covers the page padding instead of moving the page.
    <div className="overflow-x-clip">
      <div className="md:flex xl:w-screen">
        <SkipLink target={main} />
        <Sidebar navigation={navigation} accountMenu={accountMenu} />
        <TopBar
          menuOpen={menuOpenAt !== undefined}
          onMenuOpenChange={(open) => setMenuOpenAt(open ? key : undefined)}
          navigation={navigation}
          accountMenu={accountMenu}
        />
        <main
          ref={main}
          id={mainContentId}
          tabIndex={-1}
          className="min-w-0 flex-1 outline-none"
        >
          <NoticeStack>
            <CurrentPage>{children}</CurrentPage>
            <NewNotificationNotice />
            <LateFailureNotices />
            <NoticePortal>
              <SlowNavigation />
            </NoticePortal>
            <FrontendUpdateNotice />
          </NoticeStack>
        </main>
        {failure && (
          <LogOutFailure failure={failure} onRetry={logOut} onClose={dismiss} />
        )}
      </div>
    </div>
  )
}
