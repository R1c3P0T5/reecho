import { Trash2Icon } from "lucide-react"

import { type Attachment, deleteAttachment } from "@/api"
import { AttachmentItem } from "@/components/attachment-item"
import { ChallengeFieldset } from "@/components/challenge-fieldset"
import { FailureMessage } from "@/components/failure-message"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { useFileRow } from "@/hooks/use-file-row"
import { useSubmit } from "@/hooks/use-submit"
import { useViewer } from "@/hooks/use-viewer"
import { useText } from "@/i18n/language"
import { visibleText } from "@/visible-text"

type Props = {
  attachment: Attachment
  syncReadsFiles: boolean
  onDeleted: (attachmentId: string) => Promise<void>
}

export function TeamFileItem({ attachment, syncReadsFiles, onDeleted }: Props) {
  const text = useText()
  const viewer = useViewer()
  const row = useFileRow(attachment.id)
  const { submit, failure, pending } = useSubmit<void>(async () => {
    await deleteAttachment(attachment.id)
    await onDeleted(attachment.id)
  })
  const mayDelete =
    viewer.isCaptain ||
    attachment.versions.every(({ actor }) => actor.user?.id === viewer.id)
  return (
    <AttachmentItem
      {...row}
      attachment={attachment}
      syncReadsFiles={syncReadsFiles}
      action={
        mayDelete && (
          <ChallengeFieldset>
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={text.attachments.deleteNamed(
                      visibleText(attachment.name)
                    )}
                    className="-my-0.5 text-muted-foreground max-md:size-10"
                    disabled={pending}
                    focusableWhenDisabled
                    onClick={() => submit()}
                  />
                }
              >
                {pending ? <Spinner aria-hidden="true" /> : <Trash2Icon />}
              </TooltipTrigger>
              <TooltipContent>{text.delete}</TooltipContent>
            </Tooltip>
          </ChallengeFieldset>
        )
      }
      notice={failure && !pending && <FailureMessage failure={failure} />}
    />
  )
}
