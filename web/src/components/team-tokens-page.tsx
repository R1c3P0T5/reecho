import type { Membership } from "@/api"
import { TeamApiTokens } from "@/components/team-api-tokens"
import { TeamPageHeading } from "@/components/team-page-heading"
import { apiTokensHeadingId } from "@/hooks/use-item-to-focus"
import { useText } from "@/i18n/language"

export function TeamTokensPage({ team }: { team: Membership }) {
  const text = useText()
  return (
    <div className="page-main">
      <TeamPageHeading
        id={apiTokensHeadingId}
        title={text.apiTokens}
        team={team}
      />
      <TeamApiTokens teamId={team.id} />
    </div>
  )
}
