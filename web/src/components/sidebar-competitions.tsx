import type { Competition, Membership } from "@/api"
import { orderCompetitions } from "@/competition-order"
import { SidebarCompetition } from "@/components/sidebar-competition"
import { SidebarSection } from "@/components/sidebar-section"
import { useNow } from "@/hooks/use-now"
import { useText } from "@/i18n/language"

const maxShown = 5

type Props = {
  competitions: Competition[]
  teams: Membership[]
}

/** The competitions that matter most now. */
export function SidebarCompetitions({ competitions, teams }: Props) {
  const text = useText()
  const shown = orderCompetitions(competitions, useNow()).slice(0, maxShown)
  if (shown.length === 0) return null

  const teamNameOf = ({ team: teamId }: Competition) =>
    teams.length > 1 ? teams.find(({ id }) => id === teamId)?.name : undefined

  return (
    // A sidebar that opens keeps the room, or its icons would move away from the pointer.
    <div className="in-data-[sidebar=collapsed]:hidden">
      <SidebarSection title={text.recentCompetitions}>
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
