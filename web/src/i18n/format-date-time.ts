import type { Language } from "@/i18n/language"

/** Writes a server time in the browser's time zone. */
export function formatDateTime(time: string, language: Language) {
  return new Intl.DateTimeFormat(language, {
    dateStyle: "medium",
    timeStyle: "short",
    hourCycle: "h23",
  }).format(new Date(time))
}
