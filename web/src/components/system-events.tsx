import { useEffect, useRef, useState } from "react"

import { getSystemLog, type SystemLog } from "@/api"
import { FailureMessage } from "@/components/failure-message"
import { PendingButton } from "@/components/pending-button"
import { SystemEventDay } from "@/components/system-event-day"
import { itemId } from "@/hooks/use-item-to-focus"
import { useSubmit } from "@/hooks/use-submit"
import { useText } from "@/i18n/language"
import { groupByDay } from "@/system-event-days"

export function SystemEvents({ newest }: { newest: SystemLog }) {
  const text = useText()
  const [{ events, more }, setLog] = useState(newest)
  const firstAdded = useRef<string>(undefined)
  const showOlder = useRef<HTMLButtonElement>(null)

  const { submit, failure, pending } = useSubmit<void>(async () => {
    const older = await getSystemLog(events.at(-1)?.id)
    const [first] = older.events
    firstAdded.current = first && itemId("system-event", String(first.id))
    setLog({ events: [...events, ...older.events], more: older.more })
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

  if (events.length === 0) {
    return <p className="text-muted-foreground">{text.systemLog.empty}</p>
  }
  return (
    <div className="flex flex-col gap-8">
      {groupByDay(events).map((day) => (
        <SystemEventDay key={day.date} day={day} />
      ))}
      {failure && !pending && <FailureMessage failure={failure} />}
      {more && (
        <PendingButton
          ref={showOlder}
          variant="outline"
          className="self-start border-input max-md:min-h-10"
          label={text.systemLog.showOlder}
          pendingLabel={text.loading}
          pending={pending}
          onClick={() => submit()}
        />
      )}
    </div>
  )
}
