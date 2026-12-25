import { useEffect, useState } from "react"

import { type DeletedTeam, getDeletedTeams, type Membership } from "@/api"

/** Asks again when the teams of the user change. A failure keeps the last list. */
export function useDeletedTeams(teams: Membership[]) {
  const [deleted, setDeleted] = useState<DeletedTeam[]>([])
  // biome-ignore lint/correctness/useExhaustiveDependencies: a deletion and a restore change the teams
  useEffect(() => {
    let isCurrent = true
    getDeletedTeams().then(
      (loaded) => {
        if (isCurrent) setDeleted(loaded)
      },
      () => {}
    )
    return () => {
      isCurrent = false
    }
  }, [teams])
  return deleted
}
