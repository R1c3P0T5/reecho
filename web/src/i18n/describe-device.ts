import type { LoginSession } from "@/api"
import type { Text } from "@/i18n/en"

/** Puts the browser and system into words. Their names are the same in every language. */
export function describeDevice(
  { browser, system }: LoginSession,
  { sessions }: Text
) {
  if (browser && system) return sessions.browserOnSystem(browser, system)
  if (system) return sessions.unknownBrowserOnSystem(system)
  return browser || sessions.unknownDevice
}
