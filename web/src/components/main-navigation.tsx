import { SettingsIcon, TrophyIcon } from "lucide-react"
import { NavLink } from "react-router"

import type { Competition, Membership } from "@/api"
import { SidebarCompetitions } from "@/components/sidebar-competitions"
import { SidebarItem } from "@/components/sidebar-item"
import { SidebarSection } from "@/components/sidebar-section"
import { TeamSidebarItem } from "@/components/team-sidebar-item"
import { useText } from "@/i18n/language"

type Props = {
  teams: Membership[]
  competitions: Competition[]
}

export function MainNavigation({ teams, competitions }: Props) {
  const text = useText()
  return (
    <nav
      aria-label={text.mainNavigation}
      className="my-2 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overflow-x-hidden"
    >
      {/* The bottom group stays in place while these lists scroll. */}
      <div className="flex min-h-28 flex-col gap-4 overflow-y-auto overflow-x-hidden">
        <div className="flex flex-col gap-2">
          <ul>
            <li>
              <SidebarItem
                icon={<TrophyIcon />}
                label={text.competitions}
                render={<NavLink to="/" end />}
              />
            </li>
          </ul>
          <SidebarCompetitions competitions={competitions} teams={teams} />
        </div>
        {teams.length > 0 && (
          <SidebarSection title={text.teams}>
            {teams.map((team) => (
              <li key={team.id}>
                <TeamSidebarItem team={team} />
              </li>
            ))}
          </SidebarSection>
        )}
      </div>
      <ul className="mt-auto shrink-0">
        <li>
          <SidebarItem
            icon={<SettingsIcon />}
            label={text.settings}
            render={<NavLink to="/settings/account" />}
          />
        </li>
      </ul>
    </nav>
  )
}
