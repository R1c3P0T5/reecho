import { Outlet } from "react-router"

import type { User } from "@/api"
import { Frame } from "@/components/frame"
import { MainNavigation } from "@/components/main-navigation"
import { PageContent } from "@/components/page-content"

type Props = { user: User; onLeave: () => void }

/** Surrounds the pages outside a competition. */
export function MainFrame({ user, onLeave }: Props) {
  return (
    <Frame
      user={user}
      onLeave={onLeave}
      navigation={
        <MainNavigation teams={user.teams} isAdministrator={user.is_admin} />
      }
    >
      <PageContent>
        <Outlet />
      </PageContent>
    </Frame>
  )
}
