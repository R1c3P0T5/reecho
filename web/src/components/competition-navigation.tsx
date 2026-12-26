import {
  CableIcon,
  Columns3Icon,
  FileTextIcon,
  HouseIcon,
  InfoIcon,
  LayoutDashboardIcon,
  MegaphoneIcon,
  SearchIcon,
} from "lucide-react"
import { NavLink } from "react-router"

import type { Board } from "@/api"
import { competitionPath } from "@/competition-path"
import { CurrentCompetition } from "@/components/current-competition"
import { OwnChallenges } from "@/components/own-challenges"
import { SidebarItem } from "@/components/sidebar-item"
import { useText } from "@/i18n/language"
import { shortcutKeys, shortcutName } from "@/shortcut"

type Props = {
  /** Unset until it is loaded. */
  board?: Pick<Board, "competition" | "challenges">
  userId: string
  onJump: () => void
}

export function CompetitionNavigation({ board, userId, onJump }: Props) {
  const text = useText()
  const competition = board?.competition
  return (
    <nav
      aria-label={text.mainNavigation}
      className="my-2 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overflow-x-hidden"
    >
      <SidebarItem
        icon={<HouseIcon />}
        label={text.home}
        render={<NavLink to="/" end />}
      />
      {board && competition && (
        <>
          <div className="flex shrink-0 flex-col gap-2">
            <CurrentCompetition competition={competition} />
            <ul>
              <li>
                <SidebarItem
                  icon={<SearchIcon />}
                  label={text.jump.title}
                  shortcut={shortcutName("K")}
                  render={
                    <button
                      type="button"
                      aria-haspopup="dialog"
                      aria-keyshortcuts={shortcutKeys("K")}
                      onClick={onJump}
                    />
                  }
                />
              </li>
              <li>
                <SidebarItem
                  icon={<Columns3Icon />}
                  label={text.board}
                  render={<NavLink to={competitionPath(competition)} end />}
                />
              </li>
              <li>
                <SidebarItem
                  icon={<LayoutDashboardIcon />}
                  label={text.dashboard.title}
                  render={
                    <NavLink to={competitionPath(competition, "dashboard")} />
                  }
                />
              </li>
              <li>
                <SidebarItem
                  icon={<MegaphoneIcon />}
                  label={text.announcements.title}
                  render={
                    <NavLink
                      to={competitionPath(competition, "announcements")}
                    />
                  }
                />
              </li>
              <li>
                <SidebarItem
                  icon={<FileTextIcon />}
                  label={text.writeup.list.title}
                  render={
                    <NavLink to={competitionPath(competition, "writeups")} />
                  }
                />
              </li>
            </ul>
          </div>
          {/* From three entries on, the list gives way and scrolls, down to two of them. */}
          <div className="shrink-0 overflow-y-auto empty:hidden has-[li:nth-child(3)]:min-h-23 has-[li:nth-child(3)]:shrink">
            <OwnChallenges challenges={board.challenges} userId={userId} />
          </div>
          <ul className="mt-auto shrink-0">
            <li>
              <SidebarItem
                icon={<InfoIcon />}
                label={text.information}
                render={
                  <NavLink to={competitionPath(competition, "information")} />
                }
              />
            </li>
            <li>
              <SidebarItem
                icon={<CableIcon />}
                label={text.ctfd.title}
                hasWarning={competition.platform_sync_failing}
                render={
                  <NavLink
                    to={competitionPath(competition, "connection")}
                    aria-label={
                      competition.platform_sync_failing
                        ? text.ctfd.failingLink
                        : undefined
                    }
                  />
                }
              />
            </li>
          </ul>
        </>
      )}
    </nav>
  )
}
