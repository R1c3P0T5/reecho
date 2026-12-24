import { dateFormatter } from "@/i18n/formatters"
import type { Language } from "@/i18n/language"

export const formatClock = (time: number, language: Language) =>
  dateFormatter(language, {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(time))

const formatDate = (time: number, language: Language) =>
  dateFormatter(language, { month: "numeric", day: "numeric" }).format(
    new Date(time)
  )

/** Writes the time of day, after the date on another day. */
export function formatPastClock(time: number, now: number, language: Language) {
  const clock = formatClock(time, language)
  const isToday = new Date(time).toDateString() === new Date(now).toDateString()
  return isToday ? clock : `${formatDate(time, language)} ${clock}`
}

/** Writes the time of day, and the date at midnight. */
export function formatTick(time: number, language: Language) {
  const date = new Date(time)
  if (date.getHours() > 0 || date.getMinutes() > 0)
    return formatClock(time, language)
  return formatDate(time, language)
}
