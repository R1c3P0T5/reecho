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

/** Writes a server time to the second, as the log of the process is read. */
export function formatDateTimeToSecond(time: string, language: Language) {
  return dateFormatter(language, {
    dateStyle: "medium",
    timeStyle: "medium",
    hourCycle: "h23",
  }).format(new Date(time))
}

/** Writes a month and day, with the year when it is not the given one. */
export function formatShortDay(time: string, year: number, language: Language) {
  const date = new Date(time)
  return dateFormatter(language, {
    year: date.getFullYear() === year ? undefined : "numeric",
    month: "numeric",
    day: "numeric",
  }).format(date)
}

/** Writes a month, day and time, with the year when it is not the given one. */
export function formatShortDateTime(
  time: string,
  year: number,
  language: Language
) {
  const date = new Date(time)
  return dateFormatter(language, {
    year: date.getFullYear() === year ? undefined : "numeric",
    month: language === "en" ? "short" : "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date)
}

const dayMs = 86_400_000

/** Writes a short time: with the weekday within the last six days, with the date before. */
export function formatMoment(time: string, now: number, language: Language) {
  const date = new Date(time)
  const day: Intl.DateTimeFormatOptions =
    now - date.getTime() < 6 * dayMs
      ? { weekday: "short" }
      : { month: "short", day: "numeric" }
  return dateFormatter(language, {
    ...day,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date)
}
