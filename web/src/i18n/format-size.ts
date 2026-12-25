import type { Language } from "@/i18n/language"

const units = ["B", "KiB", "MiB", "GiB"]

export function formatSize(bytes: number, language: Language) {
  let size = bytes
  let unit = 0
  while (size >= 1024 && unit < units.length - 1) {
    size /= 1024
    unit++
  }
  const number = size.toLocaleString(language, { maximumFractionDigits: 1 })
  return `${number} ${units[unit]}`
}
