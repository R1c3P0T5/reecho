import { getSystemLog, type SystemEvent, type SystemLogFilter } from "@/api"
import type { LoadedEvents } from "@/loaded-events"

/** Gives the newest events of the filter, or those before the event `before`. */
export async function loadSystemEvents(
  filter: SystemLogFilter,
  before?: number
): Promise<LoadedEvents<SystemEvent>> {
  const { events, more } = await getSystemLog(filter, before)
  return {
    events,
    loadOlder: more
      ? () => loadSystemEvents(filter, events.at(-1)?.id)
      : undefined,
  }
}
