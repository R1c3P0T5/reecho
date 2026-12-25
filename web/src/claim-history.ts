import {
  type Actor,
  type Challenge,
  type ClaimHistory,
  type ClaimRecord,
  type Competition,
  getClaimHistory,
} from "@/api"
import { nowOrEnd, phaseOf } from "@/competition-phase"
import { groupBy } from "@/group-by"
import { serverNow } from "@/server-clock"

const hourMs = 3_600_000

type ShownHistory = Pick<Competition, "ends_at"> & {
  competitionId: string
  /** Infinity for the whole competition. */
  hours: number
}

/** Requests the claims of the last hours, or of the last ones before the end. */
export function loadClaimHistory({
  competitionId,
  ends_at,
  hours,
}: ShownHistory) {
  const end = nowOrEnd({ ends_at }, serverNow())
  return getClaimHistory(
    competitionId,
    new Date(Math.max(0, end - hours * hourMs))
  )
}

/** The dashboard opens with the present, or with all of a competition that is over. */
export const hoursShownAtFirst = (
  competition: Pick<Competition, "starts_at" | "ends_at">
) =>
  phaseOf(competition, serverNow()) === "over" ? Number.POSITIVE_INFINITY : 12

export type ChallengeClaim = { claim: ClaimRecord; challenge: Challenge }

export type ActorHistory = {
  /** The ID of the client, or of the user without one. */
  id: string
  name: string
  /** Null without any activity. */
  lastActivityAt: number | null
  /** The oldest first. */
  claims: ChallengeClaim[]
}

export type MemberHistory = ActorHistory & { clients: ActorHistory[] }

/** One entry for each member, and for each former member with a claim in the history. */
export function memberHistories(
  history: ClaimHistory,
  challenges: Challenge[]
): MemberHistory[] {
  const claimsByActor = groupBy(
    challengeClaims(history, challenges),
    ({ claim }) => claim.client ?? claim.user
  )
  function actorHistory(
    { id, name }: Actor["user"],
    lastEventAt?: string | null
  ): ActorHistory {
    return {
      id,
      name,
      lastActivityAt: lastEventAt ? Date.parse(lastEventAt) : null,
      claims: claimsByActor.get(id) ?? [],
    }
  }
  const actorsByUser = groupBy(history.actors, ({ actor }) => actor.user.id)
  return [...actorsByUser.values()].map((group) => {
    // A former member can be missing beside their client.
    const member = group.find(({ actor }) => !actor.client)
    const clients = group.flatMap(({ actor, last_event_at }) =>
      actor.client ? [actorHistory(actor.client, last_event_at)] : []
    )
    return {
      ...actorHistory(group[0].actor.user, member?.last_event_at),
      clients: clients.sort((one, other) => one.name.localeCompare(other.name)),
    }
  })
}

/** Joins the history with the board, either of which can be newer than the other. */
function challengeClaims(
  { claims }: ClaimHistory,
  challenges: Challenge[]
): ChallengeClaim[] {
  const recordedIds = new Set(claims.map(({ id }) => id))
  const unrecorded = challenges.flatMap((challenge) =>
    challenge.claims
      .filter(({ id, ended_at }) => !ended_at && !recordedIds.has(id))
      .map(({ actor, ...claim }) => ({
        ...claim,
        challenge: challenge.id,
        user: actor.user.id,
        client: actor.client?.id ?? null,
        end_reason: null,
      }))
  )
  const challengesById = new Map(challenges.map((each) => [each.id, each]))
  return [...claims, ...unrecorded].flatMap((claim) => {
    const challenge = challengesById.get(claim.challenge)
    return challenge ? [{ claim, challenge }] : []
  })
}
