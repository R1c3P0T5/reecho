import {
  type BoardChallenge,
  type Challenge,
  type Claim,
  type ClaimDetails,
  claimWork,
  type LastWorker,
  releaseClaim,
  renewClaim,
} from "@/api"

/** The claims that still run. A claim runs out without an answer from the server. */
export const activeClaims = (claims: Claim[], now: number) =>
  claims.filter(
    ({ ended_at, expires_at }) => !ended_at && Date.parse(expires_at) > now
  )

/** The server does not store doing and tells nothing when a claim runs out, so the page derives it. */
export function withShownState<Kind extends Challenge>(
  challenge: Kind,
  now: number
): Kind {
  const { state, claims } = challenge
  if (state !== "open" && state !== "doing") return challenge
  const active = activeClaims(claims, now)
  const shown = active.length > 0 ? "doing" : "open"
  if (shown === state) return challenge
  const times =
    shown === "doing"
      ? [Math.min(...active.map(({ started_at }) => Date.parse(started_at)))]
      : claims.map(({ ended_at, expires_at }) =>
          Date.parse(ended_at ?? expires_at)
        )
  return {
    ...challenge,
    state: shown,
    state_since:
      times.length > 0
        ? new Date(Math.max(...times)).toISOString()
        : challenge.state_since,
  }
}

const endOf = ({ ended_at, expires_at }: Claim) =>
  Date.parse(ended_at ?? expires_at)

/** A claim that runs out on the page has no end reason yet. */
const hasExpired = ({ end_reason, ended_at, expires_at }: Claim, now: number) =>
  end_reason === "expired" || (!ended_at && Date.parse(expires_at) <= now)

/** Those whose last claim of these, own or of a client, expired. */
export function expiredClaimants(claims: Claim[], now: number) {
  const userIds = new Set(claims.map(({ actor }) => actor.user.id))
  return [...userIds].filter((userId) =>
    hasExpired(
      claims
        .filter(({ actor }) => actor.user.id === userId)
        .toSorted((a, b) => endOf(b) - endOf(a))[0],
      now
    )
  )
}

/** Also tells of a claim that has run out since the board was read. */
export function hasExpiredClaim(
  { claims, expired_claimants }: BoardChallenge,
  userId: string,
  now: number
) {
  const known = claims.some(({ actor }) => actor.user.id === userId)
  return known
    ? expiredClaimants(claims, now).includes(userId)
    : expired_claimants.includes(userId)
}

/** Of all claims of a challenge. Null while one of them runs. */
export function lastWorker(claims: Claim[], now: number): LastWorker | null {
  if (activeClaims(claims, now).length > 0) return null
  const ended = claims.map(({ actor, ended_at, expires_at }) => ({
    actor,
    ended_at: ended_at ?? expires_at,
  }))
  return latestWorker(ended)
}

export const latestWorker = (workers: LastWorker[]) =>
  workers.toSorted(
    (a, b) => Date.parse(b.ended_at) - Date.parse(a.ended_at)
  )[0] ?? null

/** The work that ended last among those with a result. */
export const latestResult = (claims: Claim[]) =>
  claims
    .filter(({ result }) => result)
    .toSorted((a, b) => endOf(b) - endOf(a))[0]

/** Whether anyone can start to work on it. */
export const acceptsWork = ({ state }: Challenge) =>
  state !== "solved" && state !== "closed"

/** Whether somebody has worked on it. */
export const hasEarlierWork = ({ claims, last_claim_ended_at }: Challenge) =>
  last_claim_ended_at !== null || claims.length > 0

/** Stuck, which asks for help, or open after earlier work that nobody goes on with. */
export const needsAttention = (challenge: Challenge, now: number) =>
  challenge.state === "stuck" ||
  (challenge.state === "open" &&
    hasEarlierWork(challenge) &&
    activeClaims(challenge.claims, now).length === 0)

/** The members in the order in which they or their clients started, with the oldest claims first. */
export function claimsByMember(claims: Claim[]) {
  const oldestFirst = claims.toSorted(
    (a, b) => Date.parse(a.started_at) - Date.parse(b.started_at)
  )
  const userIds = new Set(oldestFirst.map(({ actor }) => actor.user.id))
  return [...userIds].map((id) => {
    const ofMember = oldestFirst.filter(({ actor }) => actor.user.id === id)
    return {
      user: ofMember[0].actor.user,
      own: ofMember.filter(({ actor }) => !actor.client),
      clients: claimsByClient(ofMember),
    }
  })
}

function claimsByClient(claims: Claim[]) {
  const clients = new Map(
    claims.flatMap(({ actor: { client } }) =>
      client ? [[client.id, client]] : []
    )
  )
  return [...clients.values()].map((client) => ({
    ...client,
    claims: claims.filter(({ actor }) => actor.client?.id === client.id),
  }))
}

export const withClaim = <Kind extends Challenge>(
  challenge: Kind,
  claim: Claim
): Kind => ({
  ...challenge,
  claims: [...challenge.claims.filter(({ id }) => id !== claim.id), claim],
})

/** The requests about work. `change` shows the answer of one. */
export const claimChanges = <Kind extends Challenge>(
  change: (
    request: Promise<Claim>,
    apply: (challenge: Kind, claim: Claim) => Kind,
    challenge: Challenge
  ) => Promise<unknown>
) => ({
  claim: async (challenge: Challenge, work: ClaimDetails) => {
    await change(claimWork(challenge.id, work), withClaim, challenge)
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
