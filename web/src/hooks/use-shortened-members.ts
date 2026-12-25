import { useState } from "react"

import { rowCount, shortenMembers } from "@/timeline-members"

/** Shows the rows of a long timeline that matter most until the user asks for all. */
export function useShortenedMembers<Member extends { clients: unknown[] }>(
  members: Member[],
  most: number,
  ownTimes: Parameters<typeof shortenMembers<Member>>[2],
  clientTimes: Parameters<typeof shortenMembers<Member>>[3],
  isKept: Parameters<typeof shortenMembers<Member>>[4]
) {
  const [showsAll, setShowsAll] = useState(false)
  const count = rowCount(members)
  const isLong = count > most
  const shown: ReturnType<typeof shortenMembers<Member>> =
    isLong && !showsAll
      ? shortenMembers(members, most, ownTimes, clientTimes, isKept)
      : members.map((member) => ({ member, clients: member.clients }))
  return {
    shown,
    toggle: isLong && {
      showsAll,
      count,
      onToggle: () => setShowsAll(!showsAll),
    },
  }
}
