import { SwordsIcon } from "lucide-react"
import { Link } from "react-router"

import type { Competition } from "@/api"
import { competitionPath } from "@/competition-path"
import { SidebarItem } from "@/components/sidebar-item"

type Props = {
  competition: Competition
  /** Unset where the name of the competition is enough. */
  teamName?: string
}

export function SidebarCompetition({ competition, teamName }: Props) {
  return (
    <SidebarItem
      icon={<SwordsIcon />}
      label={competition.name}
      detail={teamName}
      render={<Link to={competitionPath(competition)} />}
    />
  )
}
