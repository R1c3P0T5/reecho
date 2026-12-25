import type { NotificationPage } from "@/api"
import { FailureMessage } from "@/components/failure-message"
import { PendingButton } from "@/components/pending-button"
import { useNotifications } from "@/hooks/use-notifications"
import { useSubmit } from "@/hooks/use-submit"
import { useText } from "@/i18n/language"

/** Marks as read up to the newest one on screen. Later ones stay unread. */
export function MarkAllReadButton({ held }: { held?: NotificationPage }) {
  const text = useText().notifications
  const { loaded, unread, markReadUpTo } = useNotifications()
  const { submit, failure, pending } = useSubmit<number>(markReadUpTo)
  const shown = held ?? (loaded.state === "loaded" ? loaded.value : undefined)
  const newest = shown?.notifications[0]
  return (
    <>
      <PendingButton
        variant="ghost"
        size="sm"
        // A focusable button has no `disabled` attribute, which the styles look for.
        className="data-disabled:opacity-50"
        label={text.markAllRead}
        pendingLabel={text.markingRead}
        pending={pending}
        disabled={unread === 0}
        onClick={() => newest && submit(newest.number)}
      />
      {failure && !pending && (
        <div className="basis-full">
          <FailureMessage failure={failure} operation={text.markFailed} />
        </div>
      )}
    </>
  )
}
