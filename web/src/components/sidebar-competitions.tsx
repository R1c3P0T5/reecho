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

  // Two teams can take part in the same competition.
  const teamNameOf = ({ name, team: teamId }: Competition) =>
    shown.filter((other) => other.name === name).length > 1
      ? teams.find(({ id }) => id === teamId)?.name
      : undefined

  return (
    // A sidebar that opens keeps the room, or its icons would move away from the pointer.
    <div className="sidebar-open:opacity-100 opacity-0 transition-opacity in-data-[sidebar=collapsed]:hidden motion-reduce:transition-none">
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
