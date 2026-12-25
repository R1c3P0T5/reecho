import type { Claim } from "@/api"
import { useNow } from "@/hooks/use-now"
import { formatCountdown } from "@/i18n/format-duration"
import { useLanguage, useText } from "@/i18n/language"

const minuteMs = 60_000

type Props = {
  /** A list of claims can lack their length. */
  claim: Pick<Claim, "expires_at"> & Partial<Pick<Claim, "minutes">>
}

export function TimeLeft({ claim }: Props) {
  const text = useText()
  const { language } = useLanguage()
  const remaining = Date.parse(claim.expires_at) - useNow()
  // The shared clock can lag behind the start of the claim.
  const left = claim.minutes
    ? Math.min(remaining, claim.minutes * minuteMs)
    : remaining
  return (
    <time
      dateTime={claim.expires_at}
      className="shrink-0 whitespace-nowrap tabular-nums"
    >
      {text.timeLeft(formatCountdown(left, language))}
    </time>
  )
}
