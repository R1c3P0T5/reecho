import {
  ActivityIcon,
  ArrowLeftIcon,
  KeyRoundIcon,
  LayoutDashboardIcon,
  SettingsIcon,
  UsersIcon,
} from "lucide-react"
import { NavLink } from "react-router"

import type { Membership } from "@/api"
import { SidebarItem } from "@/components/sidebar-item"
import { SidebarSection } from "@/components/sidebar-section"
import { useText } from "@/i18n/language"
import {
  teamActivityPath,
  teamMembersPath,
  teamPath,
  teamSettingsPath,
  teamTokensPath,
} from "@/team-handle"

export function TeamNavigation({ team }: { team: Membership }) {
  const text = useText()
  const isCaptain = team.role === "captain"
  return (
    <nav
      aria-label={text.mainNavigation}
      className="my-2 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overflow-x-hidden"
    >
      <SidebarItem
        icon={<ArrowLeftIcon />}
        label={text.allCompetitions}
        render={<NavLink to="/" end />}
      />
      <SidebarSection title={team.name}>
        <li>
          <SidebarItem
            icon={<LayoutDashboardIcon />}
            label={text.overview}
            render={<NavLink to={teamPath(team.handle)} end />}
          />
        </li>
        <li>
          <SidebarItem
            icon={<UsersIcon />}
            label={text.members}
            render={<NavLink to={teamMembersPath(team.handle)} />}
          />
        </li>
        {isCaptain && (
          <li>
            <SidebarItem
              icon={<KeyRoundIcon />}
              label={text.apiTokens}
              render={<NavLink to={teamTokensPath(team.handle)} />}
            />
          </li>
        )}
        <li>
          <SidebarItem
            icon={<ActivityIcon />}
            label={text.teamActivity.link}
            render={<NavLink to={teamActivityPath(team.handle)} />}
          />
        </li>
      </SidebarSection>
      {isCaptain && (
        <ul className="mt-auto shrink-0">
          <li>
            <SidebarItem
              icon={<SettingsIcon />}
              label={text.teamSettings}
              render={<NavLink to={teamSettingsPath(team.handle)} />}
            />
          </li>
        </ul>
      )}
    </nav>
  )
}
