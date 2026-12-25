import { type ReactNode, useEffect, useState } from "react"

import type { AttachmentSource, FullChallenge } from "@/api"
import { AttachmentItem } from "@/components/attachment-item"
import { MissingFilesAdvice } from "@/components/missing-files-advice"
import { ShowAll } from "@/components/show-all"
import { TitledSection } from "@/components/titled-section"
import { UploadItem } from "@/components/upload-item"
import { useShortened } from "@/hooks/use-shortened"
import { useUploads } from "@/hooks/use-uploads"
import { useText } from "@/i18n/language"
import { onUploadSent, showUploadsOf } from "@/uploads"
import { visibleText } from "@/visible-text"

const mostShown = 5
const byName = new Intl.Collator(undefined, { numeric: true })

type Props = {
  challenge: FullChallenge
  source: AttachmentSource
  /** Asks for the challenge again, which has a new file. */
  onUploaded: () => Promise<void>
  /** What adds files here. */
  action?: ReactNode
  hint?: ReactNode
  /** Takes over the focus when the row of an upload goes away with it. */
  elementToFocus?: () => HTMLElement | null
}

/** The files of a challenge from one source, and those on their way there. */
export function AttachmentSection({
  challenge,
  source,
  onUploaded,
  action,
  hint,
  elementToFocus = () => null,
}: Props) {
  const text = useText().attachments
  const uploads = useUploads().filter(
    (upload) => upload.challenge.id === challenge.id && upload.source === source
  )
  const attachments = challenge.attachments
    .filter((attachment) => attachment.source === source)
    .sort((a, b) => byName.compare(a.name, b.name))
  // A sync reads no files of a challenge that is locked or no longer listed.
  const syncReadsFiles =
    challenge.managed_by === "ctfd" &&
    !challenge.locked &&
    !challenge.missing_on_ctfd_since
  const { shown, toggle } = useShortened(attachments, mostShown)
  const [announcement, setAnnouncement] = useState("")
  useEffect(() => showUploadsOf(challenge.id), [challenge.id])

  useEffect(
    () =>
      onUploadSent((upload, { added, attachment }) => {
        if (upload.challenge.id !== challenge.id || upload.source !== source)
          return
        const name = visibleText(attachment.name)
        if (!added) return setAnnouncement(text.unchangedNamed(name))
        setAnnouncement(text.added(name, attachment.versions.length))
        onUploaded()
      }),
    [challenge.id, source, text, onUploaded]
  )

  const hasContent = (name: string) =>
    attachments.some(
      (attachment) =>
        attachment.name === name.trim() && attachment.versions.length > 0
    )

  return (
    <TitledSection title={text.titles[source]} action={action}>
      <div className="flex flex-col gap-2 pt-2">
        {uploads.length > 0 && (
          <ul className="divide-y border-b">
            {uploads.map((upload) => (
              <UploadItem
                key={upload.id}
                upload={upload}
                isNewVersion={hasContent(upload.file.name)}
                elementToFocus={elementToFocus}
              />
            ))}
          </ul>
        )}
        {attachments.length > 0 ? (
          <ul className="divide-y">
            {shown.map((attachment) => (
              <AttachmentItem
                key={attachment.id}
                attachment={attachment}
                syncReadsFiles={syncReadsFiles}
              />
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground">{text.none[source]}</p>
        )}
        {toggle && <ShowAll {...toggle} />}
        <MissingFilesAdvice
          challenge={challenge}
          files={shown}
          syncReadsFiles={syncReadsFiles}
        />
        {hint}
        <p role="status" className="sr-only">
          {announcement}
        </p>
      </div>
    </TitledSection>
  )
}
