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

/** Within half a year, a month and day say which year is meant. */
const nearMs = 183 * dayMs

/** The year that formatShortDateTime() can leave out of a time, none for one far away. */
export function yearToOmit(time: string, now: number) {
  const date = new Date(time)
  return Math.abs(date.getTime() - now) < nearMs
    ? date.getFullYear()
    : Number.NaN
}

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

/** Writes a start and an end, without a year or a day that is clear already. */
export function formatPeriod(
  startsAt: string,
  endsAt: string,
  now: number,
  language: Language
) {
  const start = new Date(startsAt)
  const end = new Date(endsAt)
  const startYear = yearToOmit(startsAt, now)
  // The year of the start, once said or left out, is not said again.
  const endYear = Number.isNaN(startYear)
    ? start.getFullYear()
    : end.getFullYear()
  const isSameDay = start.toDateString() === end.toDateString()
  return {
    start: formatShortDateTime(startsAt, startYear, language),
    end: isSameDay
      ? formatClockTime(endsAt, language)
      : formatShortDateTime(endsAt, endYear, language),
  }
}

/** Writes the hour and minute, in the browser's time zone. */
const formatClockTime = (time: string, language: Language) =>
  dateFormatter(language, {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(time))
