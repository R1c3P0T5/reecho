import { getSystemLog, type SystemEvent } from "@/api"
import { EventLog } from "@/components/event-log"
import { PageHeading } from "@/components/page-heading"
import { SystemEventItem } from "@/components/system-event-item"
import { WhenLoaded } from "@/components/when-loaded"
import { useLoaded } from "@/hooks/use-loaded"
import { useText } from "@/i18n/language"
import type { LoadedEvents } from "@/loaded-events"

async function loadSystemEvents(
  before?: number
): Promise<LoadedEvents<SystemEvent>> {
  const { events, more } = await getSystemLog(before)
  return {
    events,
    loadOlder: more ? () => loadSystemEvents(events.at(-1)?.id) : undefined,
  }
}

/** Shows administrators what happened to the accounts. */
export function SystemLogPage() {
  const text = useText().systemLog
  const { loaded, retry } = useLoaded(loadSystemEvents, undefined)
  return (
    <div className="page-main">
      <div className="flex flex-col gap-1">
        <PageHeading>{text.title}</PageHeading>
        <p className="text-pretty text-muted-foreground">{text.detail}</p>
      </div>
      <WhenLoaded loaded={loaded} onRetry={retry}>
        {(newest) => (
          <EventLog newest={newest} idOf={({ id }) => id}>
            {(event) => <SystemEventItem key={event.id} event={event} />}
          </EventLog>
        )}
      </WhenLoaded>
    </div>
  )
}
