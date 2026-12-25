import { useId, useState } from "react"
import { useLocation } from "react-router"

import type { DeletedTeam, Membership, Team } from "@/api"
import { DeletedTeamItem } from "@/components/deleted-team-item"
import { UntrustedText } from "@/components/untrusted-text"
import { useDeletedTeams } from "@/hooks/use-deleted-teams"
import { useText } from "@/i18n/language"

type Props = { teams: Membership[]; onRestored: () => Promise<void> }

/** Shown only when the user can restore a team. */
export function DeletedTeams({ teams, onRestored }: Props) {
  const text = useText().deletedTeams
  const headingId = useId()
  const deleted = useDeletedTeams(teams)
  const justDeleted: string | undefined = useLocation().state?.deletedTeam
  const [renamed, setRenamed] = useState<Team>()
  const [gone, setGone] = useState<DeletedTeam>()

  async function showRestored(team: Team, former: DeletedTeam) {
    if (team.handle !== former.handle) setRenamed(team)
    setGone(undefined)
    await onRestored()
  }

  // Reloading the teams also asks for the deleted ones again.
  async function showGone(team: DeletedTeam) {
    setGone(team)
    await onRestored()
  }

  return (
    <>
      {renamed && (
        <p role="status" className="wrap-anywhere text-pretty">
          <UntrustedText>
            {text.newHandle(renamed.name, renamed.handle)}
          </UntrustedText>
        </p>
      )}
      {gone && (
        <p role="alert" className="wrap-anywhere text-pretty">
          <UntrustedText>{text.gone(gone.name)}</UntrustedText>
        </p>
      )}
      {deleted.length > 0 && (
        <section
          aria-labelledby={headingId}
          className="flex max-w-list flex-col gap-2 xl:max-w-none"
        >
          <h2 id={headingId} className="font-semibold">
            {text.title}
          </h2>
          {deleted.some(({ id }) => id === justDeleted) && (
            <p role="status" className="text-pretty text-muted-foreground">
              {text.justDeleted}
            </p>
          )}
          <ul className="divide-y border-y">
            {deleted.map((team) => (
              <DeletedTeamItem
                key={team.id}
                team={team}
                onRestored={showRestored}
                onGone={showGone}
              />
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
