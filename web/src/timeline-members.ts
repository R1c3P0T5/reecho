import type { Claim } from "@/api"
import type { claimsByMember } from "@/claims"

type Member = ReturnType<typeof claimsByMember>[number]

/** Those working now come first, then the most recent. */
function byRecency(
  isRunning: (claim: Claim) => boolean,
  end: (claim: Claim) => number
) {
  const rank = (claims: Claim[]) =>
    claims.some(isRunning)
      ? Number.POSITIVE_INFINITY
      : Math.max(0, ...claims.map(end))
  return (a: Claim[], b: Claim[]) => rank(b) - rank(a) || 0
}

export const rowCount = (members: Member[]) =>
  members.reduce((rows, { agents }) => rows + 1 + agents.length, 0)

/** The members and agents that fit the rows. A member stands above their agents. */
export function shortenMembers(
  members: Member[],
  most: number,
  isRunning: (claim: Claim) => boolean,
  end: (claim: Claim) => number
) {
  const compare = byRecency(isRunning, end)
  const claimsOf = ({ own, agents }: Member) => [
    ...own,
    ...agents.flatMap(({ claims }) => claims),
  ]
  let room = most
  return members
    .toSorted((a, b) => compare(claimsOf(a), claimsOf(b)))
    .flatMap((member) => {
      if (room === 0) return []
      const agents = member.agents
        .toSorted((a, b) => compare(a.claims, b.claims))
        .slice(0, room - 1)
      room -= 1 + agents.length
      return { ...member, agents }
    })
}
