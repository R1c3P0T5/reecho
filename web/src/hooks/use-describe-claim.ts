import { useNow } from "@/hooks/use-now"
import { formatMoment } from "@/i18n/format-date-time"
import { formatCountdown } from "@/i18n/format-duration"
import { useLanguage, useText } from "@/i18n/language"
import type { TimedClaim } from "@/timed-claim"
import { visibleText } from "@/visible-text"

/** Gives the title, the state, the agent, the time and the details of the work as lines. */
export function useDescribeClaim() {
  const { timeRows: text, states } = useText()
  const { language } = useLanguage()
  const now = useNow()

  return ({
    title,
    state,
    agentName,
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
    const agent = agentName ? text.agent(agentName) : ""
    // The state colors only work that runs.
    return [title, isRunning ? states[state] : "", agent, time, ...details]
      .filter(Boolean)
      .map(visibleText)
  }
}
