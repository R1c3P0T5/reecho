import { useState } from "react"
import { useLocation } from "react-router"

import type { Member } from "@/api"
import { useCorrectAddress } from "@/hooks/use-correct-address"
import { isSameName, teamMemberPath } from "@/team-handle"

/** Finds the member that the URL names, keeps them when they are renamed, and corrects the URL. */
export function useMemberByName(
  members: Member[],
  handle: string,
  name: string
) {
  const { pathname } = useLocation()
  const [shown, setShown] = useState({ name: "", id: "" })

  const named = members.find((member) => isSameName(member.name, name))
  const renamed =
    named || shown.name !== name
      ? undefined
      : members.find((member) => member.id === shown.id)
  if (named && (shown.name !== name || shown.id !== named.id)) {
    setShown({ name, id: named.id })
  }
  useCorrectAddress(renamed ? teamMemberPath(handle, renamed.name) : pathname)

  return named ?? renamed
}
