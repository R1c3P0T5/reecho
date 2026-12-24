const minuteMs = 60_000
const dayMs = 1440 * minuteMs
const steps = [5, 10, 15, 30, 60, 120, 180, 360, 720, 1440].map(
  (minutes) => minutes * minuteMs
)

/** Gives round local times between two times, at most about `most`. */
export function timeTicks(from: number, until: number, most: number) {
  const closest = (until - from) / Math.max(1, most)
  const step =
    steps.find((each) => each >= closest) ?? Math.ceil(closest / dayMs) * dayMs
  const offset = new Date(from).getTimezoneOffset() * minuteMs
  const ticks: number[] = []
  let tick = Math.ceil((from - offset) / step) * step + offset
  for (; tick <= until; tick += step) ticks.push(tick)
  return ticks
}
