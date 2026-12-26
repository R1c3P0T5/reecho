import type { User, UserNotification } from "@/api"
import { storeChoice, storedChoice } from "@/stored-choice"

export type DesktopNotificationState =
  "on" | "off" | "denied" | "unsupported" | "insecure"

const choices = ["on", "off"] as const

// The choice is of one user in this browser, so that the next one starts with it off.
const keyOf = (userId: User["id"]) => `desktop-notifications-${userId}`

const listeners = new Set<() => void>()

function changed() {
  for (const listener of listeners) listener()
}

// The permission can be taken away in the settings of the browser at any time.
navigator.permissions
  ?.query({ name: "notifications" })
  .then((status) => status.addEventListener("change", changed))
  .catch(() => {})

export function subscribeToDesktopNotifications(listener: () => void) {
  listeners.add(listener)
  // Another tab changed the choice.
  addEventListener("storage", listener)
  addEventListener("focus", listener)
  return () => {
    listeners.delete(listener)
    removeEventListener("storage", listener)
    removeEventListener("focus", listener)
  }
}

export function desktopNotificationState(
  userId: User["id"]
): DesktopNotificationState {
  if (!isSecureContext) return "insecure"
  // Chrome on Android refuses the constructor, and shows notifications of a service worker only.
  // Without a shared worker, each hidden tab would hold connections of its own.
  const isSupported =
    "Notification" in window &&
    "SharedWorker" in window &&
    "locks" in navigator &&
    !/Android/i.test(navigator.userAgent)
  if (!isSupported) return "unsupported"
  if (Notification.permission === "denied") return "denied"
  const isOn =
    Notification.permission === "granted" &&
    storedChoice(keyOf(userId), choices) === "on"
  return isOn ? "on" : "off"
}

/** Asks for the permission where the browser still has to, which takes a click. */
export async function chooseDesktopNotifications(
  userId: User["id"],
  choice: (typeof choices)[number]
) {
  const allowed =
    choice === "off" || (await Notification.requestPermission()) === "granted"
  if (allowed) storeChoice(keyOf(userId), choice)
  changed()
}

/** A lock that a tab holds while the user looks at it. */
export const lookingLock = "reecho-looking"

/** A lock that a tab holds while it shows the challenge. */
export const shownChallengeLock = (challengeId: string) =>
  `reecho-shown-${challengeId}`

/**
 * Keeps the lock of the name while `isWanted` answers true, which all tabs of the browser can see.
 * The answer is asked again when the tab gets or loses the focus or its visibility.
 */
export function holdLockWhile(name: string, isWanted: () => boolean) {
  if (!navigator.locks) return () => {}
  let release: (() => void) | undefined

  function update(wanted = isWanted()) {
    if (wanted && !release) {
      const released = new Promise<void>((resolve) => {
        release = resolve
      })
      navigator.locks.request(name, { mode: "shared" }, () => released)
    } else if (!wanted) {
      release?.()
      release = undefined
    }
  }
  // During a blur, the document can still have the focus.
  const updateSoon = () => setTimeout(update)

  update()
  addEventListener("focus", updateSoon)
  addEventListener("blur", updateSoon)
  document.addEventListener("visibilitychange", updateSoon)
  return () => {
    removeEventListener("focus", updateSoon)
    removeEventListener("blur", updateSoon)
    document.removeEventListener("visibilitychange", updateSoon)
    update(false)
  }
}

/**
 * Gives the notifications that this tab is to show, and no other tab after that.
 * None while a tab has the focus, and none of a challenge that a visible tab shows.
 */
export function claimUnnoticed(
  userId: User["id"],
  notifications: UserNotification[]
) {
  return navigator.locks.request(`reecho-claim-${userId}`, async () => {
    const { held = [] } = await navigator.locks.query()
    const names = new Set(held.map(({ name }) => name))
    if (names.has(lookingLock)) return []
    const claimed: UserNotification[] = []
    for (const notification of notifications) {
      const { number, challenge } = notification
      const claim = `reecho-claimed-${userId}-${number}`
      const isShown = challenge && names.has(shownChallengeLock(challenge.id))
      if (isShown || names.has(claim)) continue
      // Never released: it goes with the tab.
      await new Promise<void>((granted) => {
        navigator.locks.request(claim, () => {
          granted()
          return new Promise(() => {})
        })
      })
      claimed.push(notification)
    }
    return claimed
  })
}
