import { isUser } from "@/actors"
import type { Challenge } from "@/api"
import { acceptsWork, activeClaims } from "@/claims"
import { useNow } from "@/hooks/use-now"
import { useViewer } from "@/hooks/use-viewer"

/** The running work of others, and of the viewer's clients, that the viewer may end. */
export function useReleasableClaims(challenge: Challenge) {
  const viewer = useViewer()
  const claims = activeClaims(challenge.claims, useNow())
  if (!acceptsWork(challenge)) return []
  return claims.filter(
    ({ actor }) =>
      !isUser(actor, viewer.id) &&
      (viewer.isCaptain || actor.user.id === viewer.id)
  )
}
