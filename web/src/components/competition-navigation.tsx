import { Columns3Icon, TrophyIcon } from "lucide-react"
import { NavLink } from "react-router"

import type { BoardCompetition, Competition, Membership } from "@/api"
import { CurrentCompetition } from "@/components/current-competition"
import { SidebarCompetitions } from "@/components/sidebar-competitions"
import { SidebarItem } from "@/components/sidebar-item"
import { useText } from "@/i18n/language"

type Props = {
  /** Unset until it is loaded. */
  competition?: BoardCompetition
  competitions: Competition[]
  teams: Membership[]
}

export function CompetitionNavigation({
  competition,
  competitions,
  teams,
}: Props) {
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
          <SidebarCompetitions
            title={text.otherCompetitions}
            competitions={competitions.filter(
              ({ id }) => id !== competition.id
            )}
            teams={teams}
          />
        </>
      )}
    </nav>
  )
}
