import type { NotStoredReason } from "@/api"
import { useText } from "@/i18n/language"

type Props = {
  reason: NotStoredReason
  /** Whether there is older content to download here. */
  hasOlder: boolean
  syncReadsFiles: boolean
}

/** Says in a few words why the content that CTFd has is not here. */
export function NotStoredNote({ reason, hasOlder, syncReadsFiles }: Props) {
  const text = useText().attachments.notStored
  const why = text.reasons[reason]
  const outdated = syncReadsFiles ? text.outdated : text.wasOutdated
  return (
    <p className="supporting-text text-muted-foreground">
      {hasOlder ? outdated(why) : why}
    </p>
  )
}
