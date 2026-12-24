import { useState } from "react"
import { Outlet, useLocation } from "react-router"

import type { User } from "@/api"
import { AccountMenu } from "@/components/account-menu"
import { LogOutFailure } from "@/components/log-out-failure"
import { MainNavigation } from "@/components/main-navigation"
import { PageContent } from "@/components/page-content"
import { Sidebar } from "@/components/sidebar"
import { TopBar } from "@/components/top-bar"
import { useLogOut } from "@/hooks/use-log-out"

type Props = { user: User; onLeave: () => void }

export function Frame({ user, onLeave }: Props) {
  const { key } = useLocation()
  // Keyed by location, so that every navigation closes the menu.
  const [menuOpenAt, setMenuOpenAt] = useState<string>()
  const { logOut, failure, dismiss } = useLogOut(onLeave)

  const navigation = (
    <MainNavigation teams={user.teams} isAdministrator={user.is_admin} />
  )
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
        <Sidebar navigation={navigation} accountMenu={accountMenu} />
        <TopBar
          menuOpen={menuOpenAt === key}
          onMenuOpenChange={(open) => setMenuOpenAt(open ? key : undefined)}
          navigation={navigation}
          accountMenu={accountMenu}
        />
        <main className="min-w-0 flex-1">
          <PageContent>
            <Outlet />
          </PageContent>
        </main>
        {failure && (
          <LogOutFailure failure={failure} onRetry={logOut} onClose={dismiss} />
        )}
      </div>
    </div>
  )
}
