import type { Competition, Membership } from "@/api"
import { orderCompetitions } from "@/competition-order"
import { SidebarCompetition } from "@/components/sidebar-competition"
import { SidebarSection } from "@/components/sidebar-section"
import { useNow } from "@/hooks/use-now"

const maxShown = 5

type Props = {
  title: string
  competitions: Competition[]
  teams: Membership[]
}

/** The competitions that matter most now. */
export function SidebarCompetitions({ title, competitions, teams }: Props) {
  const shown = orderCompetitions(competitions, useNow()).slice(0, maxShown)
  if (shown.length === 0) return null

  const teamNameOf = ({ team: teamId }: Competition) =>
    teams.length > 1 ? teams.find(({ id }) => id === teamId)?.name : undefined

  return (
    // A sidebar that opens keeps the room, or its icons would move away from the pointer.
    <div className="in-data-[sidebar=collapsed]:hidden">
      <SidebarSection title={title}>
        {shown.map((competition) => (
          <li key={competition.id}>
            <SidebarCompetition
              competition={competition}
              teamName={teamNameOf(competition)}
            />
          </li>
        ))}
      </SidebarSection>
    </div>
  )
}
