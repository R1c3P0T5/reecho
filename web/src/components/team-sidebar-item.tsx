import { UsersIcon } from "lucide-react"
import { Link, useMatch } from "react-router"

import type { Membership } from "@/api"
import { SidebarItem } from "@/components/sidebar-item"
import { teamActivityPath, teamSettingsPath } from "@/team-handle"

export function TeamSidebarItem({ team }: { team: Membership }) {
  const settingsPath = teamSettingsPath(team.handle)
  const isSettingsPage = useMatch(settingsPath) !== null
  const isActivityPage = useMatch(teamActivityPath(team.handle)) !== null
  return (
    <SidebarItem
      icon={<UsersIcon />}
      label={team.name}
      render={
        <Link
          to={settingsPath}
          aria-current={isSettingsPage ? "page" : isActivityPage || undefined}
        />
      }
    />
  )
}
