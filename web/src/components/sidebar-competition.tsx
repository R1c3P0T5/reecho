import { Link } from "react-router"

import type { Competition } from "@/api"
import { SidebarItem } from "@/components/sidebar-item"
import { useCompetitionClock } from "@/hooks/use-competition-clock"

type Props = {
  competition: Competition
  /** Unset where it is clear which team is meant. */
  teamName?: string
}

export function SidebarCompetition({ competition, teamName }: Props) {
  const clock = useCompetitionClock(competition)
  return (
    <SidebarItem
      label={competition.name}
      detail={teamName ? `${clock} · ${teamName}` : clock}
      render={<Link to={`/competitions/${competition.id}`} />}
    />
  )
}
