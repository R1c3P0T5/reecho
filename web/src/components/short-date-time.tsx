import { useNow } from "@/hooks/use-now"
import { formatShortDateTime } from "@/i18n/format-date-time"
import { useLanguage } from "@/i18n/language"

/** A time that is near, without the year of the present. */
export function ShortDateTime({ children }: { children: string }) {
  const { language } = useLanguage()
  const year = new Date(useNow()).getFullYear()
  return (
    <time dateTime={children} className="whitespace-nowrap tabular-nums">
      {formatShortDateTime(children, year, language)}
    </time>
  )
}
