import { CircleStopIcon } from "lucide-react"
import { useId } from "react"

import { ExpiringNoticeCard } from "@/components/expiring-notice-card"
import { PendingButton } from "@/components/pending-button"
import { useText } from "@/i18n/language"
import { visibleText } from "@/visible-text"

type Props = {
  claimId: string
  challengeName: string
  isEnding: boolean
  onEnd: () => void
  onDismiss: () => void
  elementToFocus: () => HTMLElement | null
}

/** Tells of work that started by itself, and can end it. */
export function WorkStartedNotice({
  claimId,
  challengeName,
  isEnding,
  onEnd,
  onDismiss,
  elementToFocus,
}: Props) {
  const text = useText()
  const messageId = useId()
  return (
    <ExpiringNoticeCard
      restartKey={claimId}
      onDismiss={onDismiss}
      elementToFocus={elementToFocus}
    >
      <div className="flex items-center justify-between gap-3">
        <p id={messageId}>{text.workStarted(visibleText(challengeName))}</p>
        <PendingButton
          aria-describedby={messageId}
          variant="secondary"
          size="sm"
          className="shrink-0"
          icon={CircleStopIcon}
          label={text.endWork}
          pendingLabel={text.endingWork}
          pending={isEnding}
          onClick={onEnd}
        />
      </div>
    </ExpiringNoticeCard>
  )
}
