import {
  ActivityIcon,
  KeyRoundIcon,
  ScrollTextIcon,
  SlidersHorizontalIcon,
  TrophyIcon,
  UserIcon,
  UsersIcon,
} from "lucide-react"
import { NavLink } from "react-router"

import { SidebarItem } from "@/components/sidebar-item"
import { SidebarSection } from "@/components/sidebar-section"
import { useText } from "@/i18n/language"

export function SettingsNavigation({
  isAdministrator,
}: {
  isAdministrator: boolean
}) {
  const text = useText()
  return (
    <nav
      aria-label={text.mainNavigation}
      className="mt-2 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overflow-x-hidden"
    >
      <SidebarItem
        Icon={TrophyIcon}
        label={text.allCompetitions}
        render={<NavLink to="/" end />}
      />
      <SidebarSection title={text.settingsGroups.personal}>
        <li>
          <SidebarItem
            Icon={UserIcon}
            label={text.account}
            render={<NavLink to="/settings/account" />}
          />
        </li>
        <li>
          <SidebarItem
            Icon={SlidersHorizontalIcon}
            label={text.preferences}
            render={<NavLink to="/settings/preferences" />}
          />
        </li>
        <li>
          <SidebarItem
            Icon={KeyRoundIcon}
            label={text.apiTokensPage}
            render={<NavLink to="/settings/tokens" />}
          />
        </li>
      </SidebarSection>
      {isAdministrator && (
        <SidebarSection title={text.settingsGroups.system}>
          <li>
            <SidebarItem
              Icon={ActivityIcon}
              label={text.systemStatus.title}
              render={<NavLink to="/settings/system/status" />}
            />
          </li>
          <li>
            <SidebarItem
              Icon={UsersIcon}
              label={text.users.title}
              render={<NavLink to="/settings/system/users" />}
            />
          </li>
          <li>
            <SidebarItem
              Icon={ScrollTextIcon}
              label={text.systemLog.title}
              render={<NavLink to="/settings/system/log" />}
            />
          </li>
        </SidebarSection>
      )}
    </nav>
  )
}
