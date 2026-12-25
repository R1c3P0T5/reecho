import { Undo2Icon } from "lucide-react"
import { useEffect } from "react"

import { type Attachment, isGone, restoreAttachment } from "@/api"
import { DateTime } from "@/components/date-time"
import { FailureMessage } from "@/components/failure-message"
import { FileName } from "@/components/file-name"
import { NamedSentence } from "@/components/named-sentence"
import { PendingButton } from "@/components/pending-button"
import { PurgeFileMenu } from "@/components/purge-file-menu"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { useFileRow } from "@/hooks/use-file-row"
import { useNow } from "@/hooks/use-now"
import { useSubmit } from "@/hooks/use-submit"
import { useViewer } from "@/hooks/use-viewer"
import { useText } from "@/i18n/language"

const dayMs = 86_400_000

export type DeletedAttachment = {
  id: string
  name: string
  deletion: NonNullable<Attachment["deletion"]>
}

type Props = {
  file: DeletedAttachment
  /** The viewer has just deleted it, so its row takes the focus. */
  isNew: boolean
  onShown: () => void
  /** After a restore or a permanent deletion. */
  onChanged: () => Promise<void>
  onGone: (file: DeletedAttachment) => Promise<void>
}

export function DeletedFile({
  file,
  isNew,
  onShown,
  onChanged,
  onGone,
}: Props) {
  const { id, name, deletion } = file
  const text = useText()
  const words = text.attachments.deletedFiles
  const viewer = useViewer()
  const row = useFileRow(id)
  // The time of useNow can be from before the deletion.
  const now = Math.max(useNow(), Date.parse(deletion.at))
  const days = Math.max(
    1,
    Math.ceil((Date.parse(deletion.purged_at) - now) / dayMs)
  )
  const mayRestore = viewer.isCaptain || deletion.uploader_id === viewer.id
  const { submit, failure, pending } = useSubmit<void>(async () => {
    try {
      await restoreAttachment(id)
    } catch (error) {
      if (!isGone(error)) throw error
      return onGone(file)
    }
    await onChanged()
  })
  useEffect(() => {
    if (!isNew) return
    row.ref.current?.focus()
    onShown()
  }, [isNew, onShown, row.ref])

  return (
    <li
      {...row}
      tabIndex={-1}
      className="flex flex-col gap-1 rounded-sm py-2 outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="flex items-start justify-between gap-2">
        <FileName>{name}</FileName>
        {mayRestore && (
          <div className="flex shrink-0 gap-1">
            <PendingButton
              variant="outline"
              className="border-input"
              size="sm"
              icon={Undo2Icon}
              label={text.deletedItem.restore}
              pendingLabel={text.deletedItem.restoring}
              pending={pending}
              onClick={() => submit()}
            />
            <PurgeFileMenu
              id={id}
              name={name}
              onPurged={onChanged}
              onGone={() => onGone(file)}
            />
          </div>
        )}
      </div>
      <Tooltip>
        <TooltipTrigger
          closeOnClick={false}
          render={
            <button
              type="button"
              className="supporting-text self-start rounded-sm text-left text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          }
        >
          <NamedSentence
            sentence={words.summary(days)}
            names={{ actor: deletion.by.name }}
          />
        </TooltipTrigger>
        <TooltipContent className="flex-col items-start gap-0.5">
          <span>
            {words.deletedAt} <DateTime>{deletion.at}</DateTime>
          </span>
          <span>
            {words.purgedAt} <DateTime>{deletion.purged_at}</DateTime>
          </span>
        </TooltipContent>
      </Tooltip>
      {failure && !pending && <FailureMessage failure={failure} />}
    </li>
  )
}
