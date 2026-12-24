import type { Actor, Challenge, ClaimHistory, ClaimRecord } from "@/api"
import { groupBy } from "@/group-by"

export type ChallengeClaim = { claim: ClaimRecord; challenge: Challenge }

export type ActorHistory = {
  /** The ID of the agent, or of the user without one. */
  id: string
  name: string
  /** Null without any activity. */
  lastActivityAt: number | null
  /** The oldest first. */
  claims: ChallengeClaim[]
}

export type MemberHistory = ActorHistory & { agents: ActorHistory[] }

/** One entry for each member, and for each former member with a claim in the history. */
export function memberHistories(
  history: ClaimHistory,
  challenges: Challenge[]
): MemberHistory[] {
  const claimsByActor = groupBy(
    challengeClaims(history, challenges),
    ({ claim }) => claim.agent ?? claim.user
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
    // A former member can be missing beside their agent.
    const member = group.find(({ actor }) => !actor.agent)
    const agents = group.flatMap(({ actor, last_event_at }) =>
      actor.agent ? [actorHistory(actor.agent, last_event_at)] : []
    )
    return {
      ...actorHistory(group[0].actor.user, member?.last_event_at),
      agents: agents.sort((one, other) => one.name.localeCompare(other.name)),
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
        agent: actor.agent?.id ?? null,
        end_reason: null,
      }))
  )
  const challengesById = new Map(challenges.map((each) => [each.id, each]))
  return [...claims, ...unrecorded].flatMap((claim) => {
    const challenge = challengesById.get(claim.challenge)
    return challenge ? [{ claim, challenge }] : []
  })
}
