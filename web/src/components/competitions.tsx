import type { Membership } from "@/api"
import { NoTeam } from "@/components/no-team"
import { PageHeading } from "@/components/page-heading"
import { TeamCompetitions } from "@/components/team-competitions"
import { useText } from "@/i18n/language"

export function Competitions({ teams }: { teams: Membership[] }) {
  const text = useText()
  return (
    <>
      <PageHeading>{text.competitions}</PageHeading>
      {teams.length === 0 && <NoTeam />}
      {teams.map((team) => (
        <TeamCompetitions key={team.id} team={team} />
      ))}
    </>
  )
}
