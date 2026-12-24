import { HouseIcon } from "lucide-react"
import { NavLink } from "react-router"

import { SidebarItem } from "@/components/sidebar-item"
import { useText } from "@/i18n/language"

export function MainNavigation() {
  const text = useText()
  return (
    <nav aria-label={text.mainNavigation} className="mt-2 flex-1">
      <ul>
        <li>
          <SidebarItem
            Icon={HouseIcon}
            label={text.overview}
            render={<NavLink to="/" end />}
          />
        </li>
      </ul>
    </nav>
  )
}
