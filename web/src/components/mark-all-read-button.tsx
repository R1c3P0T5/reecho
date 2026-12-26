import { cn } from "cn"
import { useRef } from "react"

import type { NotificationPage } from "@/api"
import { FailureMessage } from "@/components/failure-message"
import { PendingButton } from "@/components/pending-button"
import { useFocusAfterUnmount } from "@/hooks/use-focus-after-unmount"
import { useNotifications } from "@/hooks/use-notifications"
import { useSubmit } from "@/hooks/use-submit"
import { useText } from "@/i18n/language"

type Props = {
  shown?: NotificationPage
  className?: string
  /** Takes over the focus where the button goes once nothing is unread. */
  elementToFocus?: () => HTMLElement | null
}

/** Marks as read up to the newest one on screen. Later ones stay unread. */
export function MarkAllReadButton({
  shown,
  className,
  elementToFocus = () => null,
}: Props) {
  const text = useText().notifications
  const { unread, markReadUpTo } = useNotifications()
  const { submit, failure, pending } = useSubmit<number>(markReadUpTo)
  const newest = shown?.notifications[0]
  const button = useRef<HTMLButtonElement>(null)
  useFocusAfterUnmount(button, elementToFocus)
  return (
    <>
      <PendingButton
        ref={button}
        variant="ghost"
        size="sm"
        // A focusable button has no `disabled` attribute, which the styles look for.
        className={cn("data-disabled:opacity-50", className)}
        label={text.markAllRead}
        pendingLabel={text.markingRead}
        pending={pending}
        disabled={unread === 0}
        onClick={() => newest && submit(newest.number)}
      />
      {failure && !pending && (
        <div className="order-last basis-full">
          <FailureMessage failure={failure} operation={text.markFailed} />
        </div>
      )}
    </>
  )
}
