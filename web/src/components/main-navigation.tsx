import { ScrollTextIcon, SettingsIcon, TrophyIcon } from "lucide-react"
import { NavLink } from "react-router"

import type { Competition, Membership } from "@/api"
import { SidebarCompetitions } from "@/components/sidebar-competitions"
import { SidebarItem } from "@/components/sidebar-item"
import { SidebarSection } from "@/components/sidebar-section"
import { TeamSidebarItem } from "@/components/team-sidebar-item"
import { useText } from "@/i18n/language"

type Props = {
  teams: Membership[]
  isAdministrator: boolean
  competitions: Competition[]
}

export function MainNavigation({
  teams,
  isAdministrator,
  competitions,
}: Props) {
  const text = useText()
  return (
    <nav
      aria-label={text.mainNavigation}
      className="mt-2 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overflow-x-hidden"
    >
      <ul>
        <li>
          <SidebarItem
            Icon={TrophyIcon}
            label={text.competitions}
            render={<NavLink to="/" end />}
          />
        </li>
      </ul>
      {teams.length > 0 && (
        <SidebarSection title={text.teamSettings}>
          {teams.map((team) => (
            <li key={team.id}>
              <TeamSidebarItem team={team} />
            </li>
          ))}
        </SidebarSection>
      )}
      <ul>
        <li>
          <SidebarItem
            Icon={SettingsIcon}
            label={text.userSettings}
            render={<NavLink to="/settings" />}
          />
        </li>
        {isAdministrator && (
          <li>
            <SidebarItem
              Icon={ScrollTextIcon}
              label={text.systemLog.title}
              render={<NavLink to="/system/log" />}
            />
          </li>
        )}
      </ul>
      <SidebarCompetitions
        title={text.recentCompetitions}
        competitions={competitions}
        teams={teams}
      />
    </nav>
  )
}
