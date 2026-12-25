import type { Competition } from "@/api"
import { useNow } from "@/hooks/use-now"
import { formatShortDay } from "@/i18n/format-date-time"
import { useLanguage } from "@/i18n/language"

/** The days on which a competition that has ended ran, in short. */
export function CompetitionDays({
  starts_at,
  ends_at,
}: Pick<Competition, "starts_at" | "ends_at">) {
  const { language } = useLanguage()
  const thisYear = new Date(useNow()).getFullYear()
  if (!ends_at) return null
  const start = starts_at ? new Date(starts_at) : undefined
  const end = new Date(ends_at)
  if (!starts_at || start?.toDateString() === end.toDateString()) {
    return (
      <time dateTime={ends_at}>
        {formatShortDay(ends_at, thisYear, language)}
      </time>
    )
  }
  // A year that both days share is said once.
  const isSameYear = start?.getFullYear() === end.getFullYear()
  return (
    <span className="whitespace-nowrap">
      <time dateTime={starts_at}>
        {formatShortDay(starts_at, thisYear, language)}
      </time>
      {" – "}
      <time dateTime={ends_at}>
        {formatShortDay(
          ends_at,
          isSameYear ? end.getFullYear() : thisYear,
          language
        )}
      </time>
    </span>
  )
}
