import { useContext, useRef } from "react"

import { DeletedChallenge } from "@/components/challenge-fieldset"
import { FileName } from "@/components/file-name"
import { Button } from "@/components/ui/button"
import { UploadProgress } from "@/components/upload-progress"
import { useFocusAfterRemoval } from "@/hooks/use-focus-after-removal"
import { describeUploadFailure } from "@/i18n/describe-upload-failure"
import { useText } from "@/i18n/language"
import { removeUpload, retryUpload, type Upload } from "@/uploads"
import { visibleText } from "@/visible-text"

/** Trying these again fails the same way. */
const finalCodes = [
  "file_too_large",
  "file_unreadable",
  "folder_upload",
  "invalid_attachment_name",
  "not_found",
]

type Props = {
  upload: Upload
  /** A file with this name is there, so that the upload adds a version of it. */
  isNewVersion: boolean
  /** Takes over the focus when the row goes away with it. */
  elementToFocus: () => HTMLElement | null
}

/** A file on its way to the server, or one that did not get there. */
export function UploadItem({ upload, isNewVersion, elementToFocus }: Props) {
  const text = useText()
  const row = useRef<HTMLLIElement>(null)
  const isDeleted = useContext(DeletedChallenge)
  useFocusAfterRemoval(row, elementToFocus)
  const { id, file, state, failure } = upload
  const isUnderWay = state === "waiting" || state === "sending"
  const canRetry =
    failure && !isDeleted && !finalCodes.includes(failure.code ?? "")

  const name = visibleText(file.name)

  return (
    <li
      ref={row}
      tabIndex={-1}
      className="flex flex-col gap-1 rounded-sm py-2 outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="flex items-start justify-between gap-2">
        <FileName>{file.name}</FileName>
        <Button
          variant="ghost"
          size="sm"
          className="-my-0.5 shrink-0"
          aria-label={
            isUnderWay
              ? text.attachments.cancelNamed(name)
              : text.attachments.dismissNamed(name)
          }
          onClick={() => removeUpload(id)}
        >
          {isUnderWay ? text.cancel : text.attachments.dismiss}
        </Button>
      </div>
      {isNewVersion && isUnderWay && (
        <p className="text-[13px] text-muted-foreground">
          {text.attachments.addsVersion}
        </p>
      )}
      {isUnderWay && <UploadProgress upload={upload} />}
      {failure && (
        <p role="alert" className="text-destructive">
          {describeUploadFailure(failure, text)}
        </p>
      )}
      {state === "unchanged" && (
        <p className="text-muted-foreground">{text.attachments.unchanged}</p>
      )}
      {canRetry && (
        <div>
          <Button
            variant="outline"
            size="sm"
            className="border-input"
            aria-label={text.attachments.retryNamed(name)}
            onClick={() => {
              // The button goes away.
              row.current?.focus()
              retryUpload(id)
            }}
          >
            {text.retry}
          </Button>
        </div>
      )}
    </li>
  )
}
