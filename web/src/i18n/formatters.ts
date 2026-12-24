import type { Language } from "@/i18n/language"

/** Caches each formatter, because creating one takes far longer than using it. */
function cacheFormatters<Options, Formatter>(
  create: (language: Language, options: Options) => Formatter
) {
  const cache = new Map<string, Formatter>()
  return (language: Language, options: Options) => {
    const key = language + JSON.stringify(options)
    const formatter = cache.get(key) ?? create(language, options)
    cache.set(key, formatter)
    return formatter
  }
}

export const dateFormatter = cacheFormatters(
  (language, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(language, options)
)

export const numberFormatter = cacheFormatters(
  (language, options: Intl.NumberFormatOptions) =>
    new Intl.NumberFormat(language, options)
)
