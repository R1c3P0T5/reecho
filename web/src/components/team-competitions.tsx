import { getCompetitions, isGone, type Membership } from "@/api"
import { orderCompetitions } from "@/competition-order"
import { CompetitionItem } from "@/components/competition-item"
import { DeletedCompetitions } from "@/components/deleted-competitions"
import { NewCompetition } from "@/components/new-competition"
import { UntrustedText } from "@/components/untrusted-text"
import { WhenLoaded } from "@/components/when-loaded"
import { itemId } from "@/hooks/use-item-to-focus"
import { useLoaded } from "@/hooks/use-loaded"
import { useNow } from "@/hooks/use-now"
import { useTeamEvents } from "@/hooks/use-team-events"
import { useText } from "@/i18n/language"

const competitionEvents = ["competition_changed"] as const

export function TeamCompetitions({ team }: { team: Membership }) {
  const text = useText()
  const headingId = itemId("team", team.id)
  const now = useNow()
  const { loaded, reload, refresh, retry } = useLoaded(getCompetitions, team.id)
  useTeamEvents(team.id, competitionEvents, refresh)

  // The user has just left the team, which the next answer about the user tells.
  if (loaded.state === "failed" && isGone(loaded.failure)) return null

  return (
    <section
      aria-labelledby={headingId}
      className="flex max-w-table flex-col gap-2 xl:max-w-none"
    >
      <div className="flex items-center justify-between gap-4">
        <h2
          id={headingId}
          tabIndex={-1}
          className="wrap-anywhere font-semibold text-base outline-none"
        >
          <UntrustedText>{team.name}</UntrustedText>
        </h2>
        <NewCompetition teamId={team.id} onCreated={reload} />
      </div>
      <WhenLoaded loaded={loaded} onRetry={retry}>
        {(competitions) => (
          <>
            {competitions.length > 0 ? (
              <ul className="divide-y border-y">
                {orderCompetitions(competitions, now).map((competition) => (
                  <CompetitionItem
                    key={competition.id}
                    competition={competition}
                    team={team}
                    onChanged={reload}
                  />
                ))}
              </ul>
            ) : (
              <p className="text-muted-foreground">{text.noCompetitions}</p>
            )}
            {team.role === "captain" && (
              <DeletedCompetitions
                teamId={team.id}
                competitions={competitions}
                onRestored={reload}
              />
            )}
          </>
        )}
      </WhenLoaded>
    </section>
  )
}
