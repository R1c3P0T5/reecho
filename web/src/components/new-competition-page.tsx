import { useNavigate } from "react-router"

import {
  type CompetitionDetails,
  createCompetition,
  type Membership,
} from "@/api"
import { NewCompetitionForm } from "@/components/new-competition-form"
import { PageForm } from "@/components/page-form"
import { TeamPageHeading } from "@/components/team-page-heading"
import { itemId } from "@/hooks/use-item-to-focus"
import { useText } from "@/i18n/language"
import { teamPath } from "@/team-handle"

export function NewCompetitionPage({ team }: { team: Membership }) {
  const text = useText()
  const navigate = useNavigate()
  const toTeam = teamPath(team.handle)

  async function create(details: CompetitionDetails) {
    const { id } = await createCompetition(team.id, details)
    await navigate(toTeam, { state: { created: itemId("competition", id) } })
  }

  return (
    <div className="page-main">
      <TeamPageHeading title={text.newCompetition} team={team} />
      <div className="max-w-2xl">
        <PageForm onCancel={() => navigate(toTeam)}>
          <NewCompetitionForm teamId={team.id} onSubmit={create} />
        </PageForm>
      </div>
    </div>
  )
}
