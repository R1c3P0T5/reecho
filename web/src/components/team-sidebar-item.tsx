import { UsersIcon } from "lucide-react"
import { NavLink } from "react-router"

import type { Membership } from "@/api"
import { SidebarItem } from "@/components/sidebar-item"
import { teamPath } from "@/team-handle"

export function TeamSidebarItem({ team }: { team: Membership }) {
  return (
    <SidebarItem
      icon={<UsersIcon />}
      label={team.name}
      render={<NavLink to={teamPath(team.handle)} />}
    />
  )
}
