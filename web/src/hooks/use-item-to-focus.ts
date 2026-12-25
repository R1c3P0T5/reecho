import { useEffect, useRef } from "react"

type Kind =
  | "team"
  | "competition"
  | "member"
  | "invite"
  | "event"
  | "token"
  | "conflict"
  | "session"
  | "announcement"
  | "file"

export const itemId = (kind: Kind, id: string) => `${kind}-${id}`
export const membersHeadingId = "members"
export const teamFilesHeadingId = "team-files"
export const invitesHeadingId = "invites"
export const apiTokensHeadingId = "tokens"
export const sessionsHeadingId = "sessions"
export const announcementsHeadingId = "announcements"
export const ctfdStateId = "ctfd"
export const connectionHeadingId = "ctfd-connection"
export const linkedMessageId = "linked-to-ctfd"
export const conflictsHeadingId = "ctfd-conflicts"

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

/** Focuses a heading when someone else removes the item while its dialog is open. The first heading still there counts. */
export function useFocusAfterDialogUnmount(
  open: boolean,
  elementId: string,
  ...headingIds: string[]
) {
  const headings = headingIds.join(" ")
  useEffect(() => {
    if (!open) return
    return () => {
      // The removed dialog leaves the focus on the page, a moment after it is gone.
      setTimeout(() => {
        const isLost = document.activeElement === document.body
        if (isLost && !document.getElementById(elementId)) {
          const ids = headings.split(" ")
          ids
            .map((id) => document.getElementById(id))
            .find(Boolean)
            ?.focus()
        }
      })
    }
  }, [open, elementId, headings])
}
