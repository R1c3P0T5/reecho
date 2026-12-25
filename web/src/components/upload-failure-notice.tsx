import { Link } from "react-router"

import { FileName } from "@/components/file-name"
import { Notice } from "@/components/notice"
import { UntrustedText } from "@/components/untrusted-text"
import { useUploads } from "@/hooks/use-uploads"
import { describeUploadFailure } from "@/i18n/describe-upload-failure"
import { useText } from "@/i18n/language"
import { noticeUploads } from "@/uploads"

/** Tells of the uploads that failed where the user could not see it. */
export function UploadFailureNotice() {
  const text = useText()
  const failed = useUploads().filter((upload) => upload.unnoticed)
  if (failed.length === 0) return null
  return (
    <Notice
      role="alert"
      // Without it the focus would be lost with the notice.
      elementToFocus={() => document.querySelector<HTMLElement>("main h1")}
      onDismiss={() => {
        const told = new Set(failed.map(({ id }) => id))
        noticeUploads((upload) => told.has(upload.id))
      }}
    >
      <p className="font-medium">
        {text.attachments.notUploaded(failed.length)}
      </p>
      <ul className="mt-1 flex max-h-48 flex-col gap-2 overflow-y-auto">
        {failed.map(({ id, file, challenge, failure }) => (
          <li key={id}>
            <p>
              <FileName>{file.name}</FileName>
            </p>
            <p>
              <Link
                to={`/challenges/${challenge.id}`}
                className="underline underline-offset-4"
              >
                <UntrustedText>{challenge.name}</UntrustedText>
              </Link>
            </p>
            {failure && <p>{describeUploadFailure(failure, text)}</p>}
          </li>
        ))}
      </ul>
    </Notice>
  )
}
