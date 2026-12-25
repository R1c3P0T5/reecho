import { getSystemLog, type SystemEvent } from "@/api"
import type { LoadedEvents } from "@/loaded-events"

/** Gives the newest events of the system, or those before the event `before`. */
export async function loadSystemEvents(
  before?: number
): Promise<LoadedEvents<SystemEvent>> {
  const { events, more } = await getSystemLog(before)
  return {
    events,
    loadOlder: more ? () => loadSystemEvents(events.at(-1)?.id) : undefined,
  }
}
