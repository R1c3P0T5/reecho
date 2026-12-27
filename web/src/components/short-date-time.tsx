import { useNow } from "@/hooks/use-now"
import { formatShortDateTime, yearToOmit } from "@/i18n/format-date-time"
import { useLanguage } from "@/i18n/language"

/** A time without its year, where that is clear. */
export function ShortDateTime({ children }: { children: string }) {
  const { language } = useLanguage()
  const year = yearToOmit(children, useNow())
  return (
    <time dateTime={children} className="whitespace-nowrap tabular-nums">
      {formatShortDateTime(children, year, language)}
    </time>
  )
}
