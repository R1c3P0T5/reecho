type Times = { isRunning: boolean; end: number }

type Member = { clients: unknown[] }

type ClientOf<Shown extends Member> = Shown["clients"][number]

/** Those working now come first, then the most recent. */
function byRecency(a: Times[], b: Times[]) {
  const rank = (times: Times[]) =>
    times.some(({ isRunning }) => isRunning)
      ? Number.POSITIVE_INFINITY
      : Math.max(0, ...times.map(({ end }) => end))
  return rank(b) - rank(a) || 0
}

export const rowCount = (members: Member[]) =>
  members.reduce((rows, { clients }) => rows + 1 + clients.length, 0)

/**
 * The members and clients that fit the rows. A member stands above their clients,
 * and the kept member has a row also without recent work.
 */
export function shortenMembers<Shown extends Member>(
  members: Shown[],
  most: number,
  ownTimes: (member: Shown) => Times[],
  clientTimes: (client: ClientOf<Shown>) => Times[],
  isKept: (member: Shown) => boolean
): { member: Shown; clients: ClientOf<Shown>[] }[] {
  const timesOf = (member: Shown) => [
    ...ownTimes(member),
    ...member.clients.flatMap(clientTimes),
  ]
  let room = most
  let reserved = members.some(isKept) ? 1 : 0
  return members
    .toSorted((a, b) => byRecency(timesOf(a), timesOf(b)))
    .flatMap((member) => {
      if (isKept(member)) reserved = 0
      if (room === reserved) return []
      const clients = member.clients
        .toSorted((a, b) => byRecency(clientTimes(a), clientTimes(b)))
        .slice(0, room - reserved - 1)
      room -= 1 + clients.length
      return { member, clients }
    })
}
