import { useRef } from "react"

type Kind = "team" | "competition" | "member" | "invite" | "event" | "agent"

export const itemId = (kind: Kind, id: string) => `${kind}-${id}`
export const membersHeadingId = "members"
export const invitesHeadingId = "invites"
export const agentsHeadingId = "agents"

/** Hands the item that a dialog changed to the dialog, which focuses it on closing. */
export function useItemToFocus() {
  const elementId = useRef<string>(undefined)
  return {
    setItemToFocus: (id: string) => {
      elementId.current = id
    },
    // Forgets the item, so that a cancelled dialog later does not focus it again.
    takeItemToFocus: () => {
      const taken = elementId.current
      elementId.current = undefined
      return taken ? document.getElementById(taken) : null
    },
  }
}
