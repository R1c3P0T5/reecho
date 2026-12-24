import { dateFormatter } from "@/i18n/formatters"
import type { Language } from "@/i18n/language"

/** Writes the day of a server time, in the browser's time zone. */
export function formatDay(time: string, language: Language) {
  return dateFormatter(language, { dateStyle: "full" }).format(new Date(time))
}

/** Writes the time of day to the second, in the browser's time zone. */
export function formatTimeOfDay(time: string, language: Language) {
  return dateFormatter(language, {
    timeStyle: "medium",
    hourCycle: "h23",
  }).format(new Date(time))
}

/** Writes a server time in the browser's time zone. */
export function formatDateTime(time: string, language: Language) {
  return dateFormatter(language, {
    dateStyle: "medium",
    timeStyle: "short",
    hourCycle: "h23",
  }).format(new Date(time))
}
