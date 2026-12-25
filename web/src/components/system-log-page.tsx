import { useState } from "react"

import { type SystemLogFilter, systemLogFilters } from "@/api"
import { EventLog } from "@/components/event-log"
import { PageHeading } from "@/components/page-heading"
import { SegmentedChoice } from "@/components/segmented-choice"
import { SystemEventItem } from "@/components/system-event-item"
import { WhenLoaded } from "@/components/when-loaded"
import { useLoaded } from "@/hooks/use-loaded"
import { useText } from "@/i18n/language"
import { loadSystemEvents } from "@/system-events"

/** Shows administrators what happened to the accounts. */
export function SystemLogPage() {
  const text = useText().systemLog
  const [filter, setFilter] = useState<SystemLogFilter>("all")
  const { loaded, retry } = useLoaded(loadSystemEvents, filter)
  return (
    <div className="page-main">
      <div className="flex flex-col gap-1">
        <PageHeading>{text.title}</PageHeading>
        <p className="text-pretty text-muted-foreground">{text.detail}</p>
      </div>
      <div className="self-start">
        <SegmentedChoice
          label={text.filter}
          value={filter}
          choices={systemLogFilters}
          labelOf={(choice) => text.filters[choice]}
          onChange={setFilter}
        />
      </div>
      <WhenLoaded loaded={loaded} onRetry={retry}>
        {(newest) => (
          <EventLog key={filter} newest={newest} idOf={({ id }) => id}>
            {(event) => <SystemEventItem key={event.id} event={event} />}
          </EventLog>
        )}
      </WhenLoaded>
    </div>
  )
}
