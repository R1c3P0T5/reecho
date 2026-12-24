import { cn } from "cn"

import type { Claim } from "@/api"
import { useNow } from "@/hooks/use-now"
import { formatCountdown } from "@/i18n/format-duration"
import { useLanguage, useText } from "@/i18n/language"

const minuteMs = 60_000

/** Turns red for the last five minutes. */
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
      className={cn(
        "shrink-0 whitespace-nowrap tabular-nums",
        left < 5 * minuteMs && "font-medium text-stuck"
      )}
    >
      {text.timeLeft(formatCountdown(left, language))}
    </time>
  )
}
