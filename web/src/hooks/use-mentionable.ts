import { useMemo } from "react"

import { useMemberNames } from "@/hooks/use-member-names"
import { useMembersById } from "@/hooks/use-members-by-id"
import { useViewer } from "@/hooks/use-viewer"
import { coversCategory } from "@/specialties"

/** The members that a field offers after @, those first who cover the category. */
export function useMentionable(category: string) {
  const members = useMemberNames()
  const { id: viewerId } = useViewer()
  const membersById = useMembersById()
  return useMemo(() => {
    // A mention of oneself notifies nobody.
    const others = [...members].filter(([id]) => id !== viewerId)
    const suited = others.filter(([id]) =>
      coversCategory(membersById.get(id)?.specialties ?? [], category)
    )
    return {
      names: others.map(([, name]) => name),
      first: new Set(suited.map(([, name]) => name)),
    }
  }, [members, viewerId, membersById, category])
}
