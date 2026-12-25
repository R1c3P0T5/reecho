import type { Claim } from "@/api"
import { useNow } from "@/hooks/use-now"
import { formatCountdown } from "@/i18n/format-duration"
import { useLanguage, useText } from "@/i18n/language"

const minuteMs = 60_000

export function TimeLeft({
  claim,
}: {
  claim: Pick<Claim, "expires_at" | "minutes">
}) {
  const text = useText()
  const { language } = useLanguage()
  const remaining = Date.parse(claim.expires_at) - useNow()
  // The shared clock can lag behind the start of the claim.
  const left = Math.min(remaining, claim.minutes * minuteMs)
  return (
    <time
      dateTime={claim.expires_at}
      className="shrink-0 whitespace-nowrap tabular-nums"
    >
      {text.timeLeft(formatCountdown(left, language))}
    </time>
  )
}
