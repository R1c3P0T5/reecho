import { UserXIcon } from "lucide-react"

import { actorName } from "@/actors"
import type { Actor, ListedCompetition, TeamClaim } from "@/api"
import { ActorAvatar } from "@/components/actor-avatar"
import { ActorLabel } from "@/components/actor-label"
import { useText } from "@/i18n/language"

const shown = 4

const keyOf = ({ user, client }: Actor) => `${user.id} ${client?.id ?? ""}`

type Props = {
  competition: ListedCompetition
  /** Those of the team, unset while unknown. */
  claims: TeamClaim[] | undefined
}

/** Who has an active claim in a competition. */
export function CompetitionWorkers({ competition, claims }: Props) {
  const text = useText()
  if (!claims) return null
  const actors = [
    ...new Map(
      claims
        .filter((claim) => claim.competition === competition.id)
        .map(({ actor }) => [keyOf(actor), actor])
    ).values(),
  ]
  if (actors.length === 0) {
    // Without a challenge there is nothing to claim.
    if (competition.total === 0) return null
    return (
      <p className="flex items-center gap-1.5 text-muted-foreground">
        <UserXIcon aria-hidden="true" className="size-4 shrink-0" />
        {text.unclaimed}
      </p>
    )
  }
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1">
      {actors.slice(0, shown).map((actor) => (
        <li key={keyOf(actor)} className="min-w-0">
          <ActorLabel
            avatar={<ActorAvatar actor={actor} />}
            name={actorName(actor)}
          />
        </li>
      ))}
      {actors.length > shown && (
        <li className="text-muted-foreground">
          {text.moreItems(actors.length - shown)}
        </li>
      )}
    </ul>
  )
}
