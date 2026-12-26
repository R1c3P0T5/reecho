import type { Membership } from "@/api"
import { NameLink } from "@/components/name-link"
import { UntrustedText } from "@/components/untrusted-text"
import { useText } from "@/i18n/language"
import { teamPath } from "@/team-handle"

/** Leads to where the competitions are listed. */
export function TeamPageLinks({ teams }: { teams: Membership[] }) {
  const text = useText()
  return (
    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
      <p className="text-muted-foreground">{text.onTeamPages}</p>
      <ul className="contents">
        {teams.map((team) => (
          <li key={team.id} className="wrap-anywhere">
            <NameLink to={teamPath(team.handle)} className="font-medium">
              <UntrustedText>{team.name}</UntrustedText>
            </NameLink>
          </li>
        ))}
      </ul>
    </div>
  )
}
