import type { Competition } from "@/api"
import { ShortDateTime } from "@/components/short-date-time"
import { useNow } from "@/hooks/use-now"
import { formatPeriod } from "@/i18n/format-date-time"
import { formatHours } from "@/i18n/format-duration"
import { useLanguage, useText } from "@/i18n/language"

type Props = Pick<Competition, "starts_at" | "ends_at">

/** The start, the end and the length. A competition can lack either time. */
export function CompetitionPeriod({ starts_at, ends_at }: Props) {
  const text = useText()
  if (starts_at && ends_at) {
    return <StartToEnd startsAt={starts_at} endsAt={ends_at} />
  }
  const time = starts_at ?? ends_at
  if (!time) return <p className="text-muted-foreground">{text.noTime}</p>
  return (
    <p>
      {starts_at ? text.starts : text.ends}{" "}
      <ShortDateTime>{time}</ShortDateTime>
    </p>
  )
}

function StartToEnd({
  startsAt,
  endsAt,
}: {
  startsAt: string
  endsAt: string
}) {
  const { language } = useLanguage()
  const { start, end } = formatPeriod(startsAt, endsAt, useNow(), language)
  const length = Date.parse(endsAt) - Date.parse(startsAt)
  return (
    <>
      <p className="tabular-nums">
        <time dateTime={startsAt} className="whitespace-nowrap">
          {start}
        </time>
        {" – "}
        <time dateTime={endsAt} className="whitespace-nowrap">
          {end}
        </time>
      </p>
      <p className="text-muted-foreground tabular-nums">
        {formatHours(length, language)}
      </p>
    </>
  )
}
