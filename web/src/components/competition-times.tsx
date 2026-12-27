import type { Competition } from "@/api"
import { DateTime } from "@/components/date-time"
import { useText } from "@/i18n/language"

export function CompetitionTimes({
  starts_at,
  ends_at,
}: Pick<Competition, "starts_at" | "ends_at">) {
  const text = useText()
  if (starts_at && ends_at) {
    return (
      <>
        <DateTime>{starts_at}</DateTime> – <DateTime>{ends_at}</DateTime>
      </>
    )
  }
  if (starts_at) {
    return (
      <>
        {text.starts} <DateTime>{starts_at}</DateTime>
      </>
    )
  }
  if (ends_at) {
    return (
      <>
        {text.ends} <DateTime>{ends_at}</DateTime>
      </>
    )
  }
}
