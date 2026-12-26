import { type ReactNode, useRef } from "react"

import type { Membership, User } from "@/api"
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
import { useIsPhone } from "@/hooks/use-is-phone"
import { useLogOut } from "@/hooks/use-log-out"
import { useOpenUntilNavigation } from "@/hooks/use-open-until-navigation"

type Props = {
  user: User
  /** The one team that the page or the account means. */
  myTeam?: Membership
  onLeave: () => void
  navigation: ReactNode
  children: ReactNode
  /** The search of the challenges takes the place of the menu on a phone. */
  isJumping: boolean
}

export function Frame({
  user,
  myTeam,
  onLeave,
  navigation,
  children,
  isJumping,
}: Props) {
  const main = useRef<HTMLElement>(null)
  const [menuOpen, setMenuOpen] = useOpenUntilNavigation(isJumping)
  const isPhone = useIsPhone()
  // Above that width, the top bar is hidden but a sheet of it would stay.
  const [notificationsOpen, setNotificationsOpen] = useOpenUntilNavigation(
    isJumping || !isPhone
  )
  const { logOut, failure, dismiss } = useLogOut(onLeave)
  useDesktopNotifications(user.id)

  const accountMenu = (
    <AccountMenu
      user={user}
      team={myTeam}
      onLogOut={() => {
        setMenuOpen(false)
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
          menuOpen={menuOpen}
          onMenuOpenChange={setMenuOpen}
          notificationsOpen={notificationsOpen}
          onNotificationsOpenChange={setNotificationsOpen}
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
