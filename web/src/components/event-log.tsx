import { type ReactNode, useEffect, useRef, useState } from "react"

import { EventDay } from "@/components/event-day"
import { FailureMessage } from "@/components/failure-message"
import { PendingButton } from "@/components/pending-button"
import { groupByDay } from "@/event-days"
import { itemId } from "@/hooks/use-item-to-focus"
import { useSubmit } from "@/hooks/use-submit"
import { useText } from "@/i18n/language"
import type { LoadedEvents } from "@/loaded-events"

type Props<Event> = {
  newest: LoadedEvents<Event>
  /** The events since `newest` was loaded, newest first. */
  newer?: Event[]
  idOf: (event: Event) => number
  /** Gives the EventItem of the event. */
  children: (event: Event) => ReactNode
}

export function EventLog<Event extends { at: string }>({
  newest,
  newer = [],
  idOf,
  children,
}: Props<Event>) {
  const text = useText()
  const [{ events, loadOlder }, setLoaded] = useState(newest)
  const firstAdded = useRef<string>(undefined)
  const showOlder = useRef<HTMLButtonElement>(null)

  const { submit, failure, pending } = useSubmit<
    () => Promise<LoadedEvents<Event>>
  >(async (load) => {
    const older = await load()
    const [first] = older.events
    firstAdded.current = first && itemId("event", String(idOf(first)))
    setLoaded({ ...older, events: [...events, ...older.events] })
  })

  // biome-ignore lint/correctness/useExhaustiveDependencies: runs once the added events are on the page
  useEffect(() => {
    if (!firstAdded.current) return
    const added = document.getElementById(firstAdded.current)
    firstAdded.current = undefined
    // Without the button, the focus is on the body.
    const unmoved = [showOlder.current, document.body]
    if (unmoved.some((element) => element === document.activeElement)) {
      added?.focus({ preventScroll: true })
    }
  }, [events])

  const allEvents = [...newer, ...events]
  if (allEvents.length === 0) {
    return <p className="text-muted-foreground">{text.noEvents}</p>
  }
  return (
    <div className="flex flex-col gap-8">
      {groupByDay(allEvents).map(({ date, events }) => (
        <EventDay key={date} date={date} at={events[0].at}>
          {events.map(children)}
        </EventDay>
      ))}
      {failure && !pending && <FailureMessage failure={failure} />}
      {loadOlder && (
        <PendingButton
          ref={showOlder}
          variant="outline"
          className="self-start border-input max-md:min-h-10"
          label={text.showOlderEvents}
          pendingLabel={text.loading}
          pending={pending}
          onClick={() => submit(loadOlder)}
        />
      )}
    </div>
  )
}
