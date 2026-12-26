import { useSyncExternalStore } from "react"

import type { User } from "@/api"
import {
  desktopNotificationState,
  subscribeToDesktopNotifications,
} from "@/desktop-notifications"

export function useDesktopNotificationState(userId: User["id"]) {
  return useSyncExternalStore(subscribeToDesktopNotifications, () =>
    desktopNotificationState(userId)
  )
}
