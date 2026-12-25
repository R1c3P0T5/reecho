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
  members.reduce((rows, { clients }) => rows + 1 + clients.length, 0)

/** The members and clients that fit the rows. A member stands above their clients. */
export function shortenMembers(
  members: Member[],
  most: number,
  isRunning: (claim: Claim) => boolean,
  end: (claim: Claim) => number
) {
  const compare = byRecency(isRunning, end)
  const claimsOf = ({ own, clients }: Member) => [
    ...own,
    ...clients.flatMap(({ claims }) => claims),
  ]
  let room = most
  return members
    .toSorted((a, b) => compare(claimsOf(a), claimsOf(b)))
    .flatMap((member) => {
      if (room === 0) return []
      const clients = member.clients
        .toSorted((a, b) => compare(a.claims, b.claims))
        .slice(0, room - 1)
      room -= 1 + clients.length
      return { ...member, clients }
    })
}
