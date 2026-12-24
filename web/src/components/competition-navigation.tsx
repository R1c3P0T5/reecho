import {
  CableIcon,
  Columns3Icon,
  InfoIcon,
  LayoutDashboardIcon,
  TrophyIcon,
} from "lucide-react"
import { NavLink } from "react-router"

import type { Board, Competition, Membership } from "@/api"
import {
  competitionCTFdPath,
  competitionDashboardPath,
  competitionInformationPath,
} from "@/competition-path"
import { CurrentCompetition } from "@/components/current-competition"
import { OwnChallenges } from "@/components/own-challenges"
import { SidebarCompetitions } from "@/components/sidebar-competitions"
import { SidebarItem } from "@/components/sidebar-item"
import { useText } from "@/i18n/language"

type Props = {
  /** Unset until it is loaded. */
  board?: Pick<Board, "competition" | "challenges">
  userId: string
  competitions: Competition[]
  teams: Membership[]
}

export function CompetitionNavigation({
  board,
  userId,
  competitions,
  teams,
}: Props) {
  const text = useText()
  const competition = board?.competition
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
      {board && competition && (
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
            <li>
              <SidebarItem
                Icon={LayoutDashboardIcon}
                label={text.dashboard.title}
                render={
                  <NavLink to={competitionDashboardPath(competition.id)} />
                }
              />
            </li>
            <li>
              <SidebarItem
                Icon={InfoIcon}
                label={text.information}
                render={
                  <NavLink to={competitionInformationPath(competition.id)} />
                }
              />
            </li>
            <li>
              <SidebarItem
                Icon={CableIcon}
                label={text.ctfd.title}
                render={<NavLink to={competitionCTFdPath(competition.id)} />}
              />
            </li>
          </ul>
          <OwnChallenges challenges={board.challenges} userId={userId} />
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
