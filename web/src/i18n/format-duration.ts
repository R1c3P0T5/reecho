import { numberFormatter } from "@/i18n/formatters"
import type { Language } from "@/i18n/language"

type Unit = "day" | "hour" | "minute"

const minuteMs = 60_000

const formatUnit = (value: number, unit: Unit, language: Language) =>
  numberFormatter(language, {
    style: "unit",
    unit,
    unitDisplay: "short",
  }).format(value)

/** Gives how long something lasts in hours, as the length of a competition is said. */
export const formatHours = (ms: number, language: Language) =>
  formatUnit(Math.round(ms / (60 * minuteMs)), "hour", language)

/** Gives the largest unit only. */
export function formatAge(ms: number, language: Language) {
  const minutes = Math.floor(ms / minuteMs)
  if (minutes < 1) return `<${formatUnit(1, "minute", language)}`
  if (minutes < 60) return formatUnit(minutes, "minute", language)
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return formatUnit(hours, "hour", language)
  return formatUnit(Math.floor(hours / 24), "day", language)
}

/** Gives the two largest units, because the last hours of a competition count. */
export function formatCountdown(ms: number, language: Language) {
  const minutes = Math.ceil(ms / minuteMs)
  const days = Math.floor(minutes / 1440)
  const hours = Math.floor((minutes % 1440) / 60)
  const parts: [number, Unit][] =
    days > 0
      ? [
          [days, "day"],
          [hours, "hour"],
        ]
      : [
          [hours, "hour"],
          [minutes % 60, "minute"],
        ]
  return parts
    .filter(([value]) => value > 0)
    .map(([value, unit]) => formatUnit(value, unit, language))
    .join(" ")
}
