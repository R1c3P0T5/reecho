import {
  type Challenge,
  type Claim,
  type ClaimDetails,
  claimWork,
  releaseClaim,
  renewClaim,
} from "@/api"

/** The claims that still run. A claim runs out without an answer from the server. */
export const activeClaims = (claims: Claim[], now: number) =>
  claims.filter(
    ({ ended_at, expires_at }) => !ended_at && Date.parse(expires_at) > now
  )

/** Whether anyone can start to work on it. */
export const acceptsWork = ({ state }: Challenge) =>
  state !== "solved" && state !== "closed"

/** Started, but nobody works on it now. */
export const isUnclaimed = ({ state, claims }: Challenge, now: number) =>
  (state === "doing" || state === "stuck") &&
  activeClaims(claims, now).length === 0

/** The members in the order in which they or their agents started, with the oldest claims first. */
export function claimsByMember(claims: Claim[]) {
  const oldestFirst = claims.toSorted(
    (a, b) => Date.parse(a.started_at) - Date.parse(b.started_at)
  )
  const userIds = new Set(oldestFirst.map(({ actor }) => actor.user.id))
  return [...userIds].map((id) => {
    const ofMember = oldestFirst.filter(({ actor }) => actor.user.id === id)
    return {
      user: ofMember[0].actor.user,
      own: ofMember.filter(({ actor }) => !actor.agent),
      agents: claimsByAgent(ofMember),
    }
  })
}

function claimsByAgent(claims: Claim[]) {
  const agents = new Map(
    claims.flatMap(({ actor: { agent } }) => (agent ? [[agent.id, agent]] : []))
  )
  return [...agents.values()].map((agent) => ({
    ...agent,
    claims: claims.filter(({ actor }) => actor.agent?.id === agent.id),
  }))
}

export const withClaim = <Kind extends Challenge>(
  challenge: Kind,
  claim: Claim
): Kind => ({
  ...challenge,
  claims: [...challenge.claims.filter(({ id }) => id !== claim.id), claim],
})

/** The server starts an open challenge that somebody works on. */
export function withStartedWork<Kind extends Challenge>(
  challenge: Kind,
  claim: Claim
): Kind {
  const claimed = withClaim(challenge, claim)
  return challenge.state === "open"
    ? {
        ...claimed,
        state: "doing",
        state_since: claim.started_at,
        state_note: "",
      }
    : claimed
}

/** The requests about work. `change` shows the answer of one. */
export const claimChanges = <Kind extends Challenge>(
  change: (
    request: Promise<Claim>,
    apply: (challenge: Kind, claim: Claim) => Kind,
    challenge: Challenge
  ) => Promise<unknown>
) => ({
  claim: async (challenge: Challenge, work: ClaimDetails) => {
    await change(claimWork(challenge.id, work), withStartedWork, challenge)
  },
  renew: async (challenge: Challenge, { id }: Claim) => {
    await change(renewClaim(id), withClaim, challenge)
  },
  release: async (challenge: Challenge, { id }: Claim) => {
    await change(releaseClaim(id), withClaim, challenge)
  },
  report: async (challenge: Challenge, { id }: Claim, result: string) => {
    await change(releaseClaim(id, result), withClaim, challenge)
  },
})
