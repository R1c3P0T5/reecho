import type { Language } from "@/i18n/language"

export function formatList(items: string[], language: Language) {
  return new Intl.ListFormat(language).format(items)
}
