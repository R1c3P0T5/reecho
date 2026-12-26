import { FileName } from "@/components/file-name"
import { NameLink } from "@/components/name-link"
import { NoticeCard, type NoticeProps } from "@/components/notice-card"
import { UntrustedText } from "@/components/untrusted-text"
import { describeUploadFailure } from "@/i18n/describe-upload-failure"
import { useText } from "@/i18n/language"
import { noticeUploads, type Upload } from "@/uploads"

type Props = Pick<NoticeProps, "role" | "elementToFocus"> & {
  uploads: Upload[]
}

/** Tells of the uploads that failed where the user could not see it. */
export function UploadFailureCard({ uploads, ...notice }: Props) {
  const text = useText()
  return (
    <NoticeCard
      {...notice}
      onDismiss={() => {
        const told = new Set(uploads.map(({ id }) => id))
        noticeUploads((upload) => told.has(upload.id))
      }}
    >
      <p className="font-medium">
        {text.attachments.notUploaded(uploads.length)}
      </p>
      <ul className="mt-1 flex max-h-48 flex-col gap-2 overflow-y-auto">
        {uploads.map(({ id, file, challenge, failure }) => (
          <li key={id}>
            <p>
              <FileName>{file.name}</FileName>
            </p>
            <p>
              <NameLink
                to={`/challenges/${challenge.id}`}
                className="font-medium"
              >
                <UntrustedText>{challenge.name}</UntrustedText>
              </NameLink>
            </p>
            {failure && <p>{describeUploadFailure(failure, text)}</p>}
          </li>
        ))}
      </ul>
    </NoticeCard>
  )
}
