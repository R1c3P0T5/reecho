import { storeChoice } from "@/stored-choice"

export const seenVersionKey = (userId: string, challengeId: string) =>
  `seen-version:${userId}:${challengeId}`

export function storedVersion(key: string) {
  try {
    return Number(localStorage.getItem(key)) || 0
  } catch {
    // The browser blocks storage.
    return 0
  }
}

/** The version that the user has seen in this browser. The first visit sees the current one. */
export const seenVersion = (key: string, current: number) =>
  // A server that went back to a backup counts from a lower number.
  Math.min(storedVersion(key) || current, current)

export const storeSeenVersion = (key: string, version: number) =>
  storeChoice(key, String(version))
