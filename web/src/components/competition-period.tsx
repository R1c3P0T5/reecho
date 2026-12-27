import { useNow } from "@/hooks/use-now"
import { formatPeriod } from "@/i18n/format-date-time"
import { formatHours } from "@/i18n/format-duration"
import { useLanguage } from "@/i18n/language"

type Props = { starts_at: string; ends_at: string }

/** The start, the end and the length. */
export function CompetitionPeriod({ starts_at, ends_at }: Props) {
  const { language } = useLanguage()
  const { start, end } = formatPeriod(starts_at, ends_at, useNow(), language)
  const length = Date.parse(ends_at) - Date.parse(starts_at)
  return (
    <>
      <p className="tabular-nums">
        <time dateTime={starts_at} className="whitespace-nowrap">
          {start}
        </time>
        {" – "}
        <time dateTime={ends_at} className="whitespace-nowrap">
          {end}
        </time>
      </p>
      <p className="text-muted-foreground tabular-nums">
        {formatHours(length, language)}
      </p>
    </>
  )
}
