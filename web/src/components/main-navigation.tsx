import {
  ScrollTextIcon,
  SettingsIcon,
  TrophyIcon,
  UsersIcon,
} from "lucide-react"
import { NavLink } from "react-router"

import type { Membership } from "@/api"
import { SidebarItem } from "@/components/sidebar-item"
import { useText } from "@/i18n/language"
import { teamSettingsPath } from "@/team-handle"

type Props = { teams: Membership[]; isAdministrator: boolean }

export function MainNavigation({ teams, isAdministrator }: Props) {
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
        <section aria-labelledby="team-settings-navigation">
          <h2
            id="team-settings-navigation"
            className="sidebar-open:opacity-100 truncate px-2.5 pb-1 text-muted-foreground text-xs opacity-0 transition-opacity motion-reduce:transition-none"
          >
            {text.teamSettings}
          </h2>
          <ul>
            {teams.map((team) => (
              <li key={team.id}>
                <SidebarItem
                  Icon={UsersIcon}
                  label={team.name}
                  render={<NavLink to={teamSettingsPath(team.handle)} />}
                />
              </li>
            ))}
          </ul>
        </section>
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
    </nav>
  )
}
