import { Columns3Icon, TrophyIcon } from "lucide-react"
import { NavLink } from "react-router"

import type { BoardCompetition } from "@/api"
import { CurrentCompetition } from "@/components/current-competition"
import { SidebarItem } from "@/components/sidebar-item"
import { useText } from "@/i18n/language"

/** `competition` is unset until it is loaded. */
export function CompetitionNavigation({
  competition,
}: {
  competition?: BoardCompetition
}) {
  const text = useText()
  return (
    <nav
      aria-label={text.mainNavigation}
      className="mt-2 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overflow-x-hidden"
    >
      <SidebarItem
        Icon={TrophyIcon}
        label={text.allCompetitions}
        render={<NavLink to="/" end />}
      />
      {competition && (
        <>
          <CurrentCompetition competition={competition} />
          <ul>
            <li>
              <SidebarItem
                Icon={Columns3Icon}
                label={text.board}
                render={<NavLink to={`/competitions/${competition.id}`} end />}
              />
            </li>
          </ul>
        </>
      )}
    </nav>
  )
}
