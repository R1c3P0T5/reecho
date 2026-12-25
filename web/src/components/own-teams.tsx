import { useId } from "react"

import type { Membership } from "@/api"
import { NameLink } from "@/components/name-link"
import { UntrustedText } from "@/components/untrusted-text"
import { useText } from "@/i18n/language"
import { teamSettingsPath } from "@/team-handle"

export function OwnTeams({ teams }: { teams: Membership[] }) {
  const text = useText()
  const headingId = useId()
  return (
    <section
      aria-labelledby={headingId}
      className="flex max-w-list flex-col gap-2 xl:max-w-none"
    >
      <h2 id={headingId} className="font-semibold">
        {text.teams}
      </h2>
      {teams.length > 0 ? (
        <ul className="divide-y border-y">
          {teams.map((team) => (
            <li
              key={team.id}
              className="grid min-h-12 grid-cols-[minmax(0,1fr)_5rem] items-center gap-x-4 py-2"
            >
              <NameLink
                to={teamSettingsPath(team.handle)}
                className="wrap-anywhere justify-self-start"
              >
                <UntrustedText>{team.name}</UntrustedText>
              </NameLink>
              <p className="text-muted-foreground">{text.roles[team.role]}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground">{text.noTeam.title}</p>
      )}
    </section>
  )
}
