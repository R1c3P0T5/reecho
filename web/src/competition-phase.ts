import type { Competition } from "@/api"

export function phaseOf({ starts_at, ends_at }: Competition, now: number) {
  if (ends_at && Date.parse(ends_at) <= now) return "over"
  if (!starts_at) return "unscheduled"
  return Date.parse(starts_at) <= now ? "running" : "upcoming"
}
