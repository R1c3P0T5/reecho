/** The Date header drops the fraction of its second, and the answer takes a while. */
const toleranceMs = 2_000

let aheadMs = 0
let onAdjust = () => {}

/** The time on the clock of the server, which gives every time that the page compares with it. */
export const serverNow = () => Date.now() + aheadMs

/** Follows the clock of the server where it differs from that of the browser. */
export function adjustClock(response: Response, requestedAt: number) {
  const now = Date.now()
  const measuredMs = Date.parse(response.headers.get("Date") ?? "") - now
  const isSlow = now - requestedAt > toleranceMs
  // NaN stands for an answer without the header.
  if (isSlow || !(Math.abs(measuredMs - aheadMs) > toleranceMs)) return
  aheadMs = measuredMs
  onAdjust()
}

export function onClockAdjusted(callback: () => void) {
  onAdjust = callback
}
