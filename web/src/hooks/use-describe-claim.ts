import { useNow } from "@/hooks/use-now"
import { formatMoment } from "@/i18n/format-date-time"
import { formatCountdown } from "@/i18n/format-duration"
import { useLanguage, useText } from "@/i18n/language"
import type { TimedClaim } from "@/timed-claim"
import { visibleText } from "@/visible-text"

/** Gives the title, the state, the category, the client, the time and the details as lines. */
export function useDescribeClaim() {
  const { timeRows: text, states } = useText()
  const { language } = useLanguage()
  const now = useNow()

  return ({
    title,
    state,
    category = "",
    clientName,
    details,
    start,
    end,
    isRunning,
  }: TimedClaim) => {
    const from = formatMoment(new Date(start).toISOString(), now, language)
    const length = formatCountdown(
      Math.max(60_000, end - (isRunning ? now : start)),
      language
    )
    const time = isRunning
      ? text.runningClaim(from, length)
      : text.endedClaim(from, length)
    const client = clientName ? text.client(clientName) : ""
    // The state is that of now, which work that ended may not have had.
    const current = isRunning ? states[state] : ""
    return [title, current, category, client, time, ...details]
      .filter(Boolean)
      .map(visibleText)
  }
}
