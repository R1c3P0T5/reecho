import type { UserNotification } from "@/api"

/** The types of the events whose notifications can be announced. */
export const announcedEvents: readonly string[] = [
  "challenge_moved",
  "commented",
  "finding_judged",
]

/** A mention of the user, which has an excerpt, or a verdict on a finding of theirs. */
export const isAnnounced = ({ event, excerpt }: UserNotification) =>
  excerpt !== null || event.type === "finding_judged"
