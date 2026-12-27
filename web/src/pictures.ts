import { useSyncExternalStore } from "react"

type Pictured = { id: string; picture: string | null }

/** The hash of the profile picture by user ID, as the last answer that named the user had it. */
const pictures = new Map<string, string>()
const listeners = new Set<() => void>()

export function rememberPictures(users: Pictured[]) {
  let changed = false
  for (const { id, picture } of users) {
    if ((pictures.get(id) ?? null) === picture) continue
    if (picture) pictures.set(id, picture)
    else pictures.delete(id)
    changed = true
  }
  if (changed) for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const usePicture = (userId: string) =>
  useSyncExternalStore(subscribe, () => pictures.get(userId))
