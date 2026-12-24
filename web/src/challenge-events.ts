import type { ChallengeEvent, EventPage } from "@/api"

/** Puts the newest page before the known events, which it can overlap. */
export function withNewest(known: EventPage, newest: EventPage): EventPage {
  const [latest] = known.events
  const isGap =
    newest.more && latest && newest.events.every(({ seq }) => seq > latest.seq)
  // Without what lies in between, the list starts over.
  if (!latest || isGap) return newest
  const added = newest.events.filter(({ seq }) => seq > latest.seq)
  return { events: [...added, ...known.events], more: known.more }
}

/** Adds the page that was loaded before the event `before`. */
export function withOlder(
  known: EventPage,
  before: ChallengeEvent,
  older: EventPage
): EventPage {
  if (known.events.at(-1)?.seq !== before.seq) return known
  return { events: [...known.events, ...older.events], more: older.more }
}
