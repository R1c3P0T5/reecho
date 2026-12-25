import { cn } from "cn"
import { useContext, useEffect, useRef, useState } from "react"

import {
  type AttachmentSource,
  type FullChallenge,
  maxAttachmentBytes,
} from "@/api"
import { AttachmentItem } from "@/components/attachment-item"
import {
  ChallengeFieldset,
  DeletedChallenge,
} from "@/components/challenge-fieldset"
import { MissingFilesAdvice } from "@/components/missing-files-advice"
import { ShowAll } from "@/components/show-all"
import { TitledSection } from "@/components/titled-section"
import { UploadButton } from "@/components/upload-button"
import { UploadItem } from "@/components/upload-item"
import { useFileDrop } from "@/hooks/use-file-drop"
import { useShortened } from "@/hooks/use-shortened"
import { useUploads } from "@/hooks/use-uploads"
import { useViewer } from "@/hooks/use-viewer"
import { formatSize } from "@/i18n/format-size"
import { useLanguage, useText } from "@/i18n/language"
import {
  addUploads,
  onUploadSent,
  type PickedFile,
  showUploadsOf,
} from "@/uploads"
import { visibleText } from "@/visible-text"

const mostShown = 5
const byName = new Intl.Collator(undefined, { numeric: true })

type Props = {
  challenge: FullChallenge
  source: AttachmentSource
  /** Asks for the challenge again, which has a new file. */
  onUploaded: () => Promise<void>
}

/** The files of a challenge from one source, and those on their way there. */
export function AttachmentSection({ challenge, source, onUploaded }: Props) {
  const { language } = useLanguage()
  const text = useText().attachments
  const viewer = useViewer()
  const button = useRef<HTMLButtonElement>(null)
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
  const add = (files: PickedFile[]) =>
    addUploads(
      {
        userId: viewer.id,
        challenge: { id: challenge.id, name: challenge.name },
        source,
      },
      files
    )
  const { isOver, handlers } = useFileDrop(add, useContext(DeletedChallenge))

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
    // Dropping is another way to do what the button does.
    <div
      {...handlers}
      className={cn(
        "min-w-0 rounded-sm",
        isOver && "outline-2 outline-foreground outline-offset-4 outline-dashed"
      )}
    >
      <TitledSection
        title={text.titles[source]}
        action={
          <ChallengeFieldset>
            <UploadButton
              ref={button}
              label={text.upload}
              name={text.uploadTo[source]}
              onFiles={add}
            />
          </ChallengeFieldset>
        }
      >
        <div className="flex flex-col gap-2 pt-2">
          {uploads.length > 0 && (
            <ul className="divide-y border-b">
              {uploads.map((upload) => (
                <UploadItem
                  key={upload.id}
                  upload={upload}
                  isNewVersion={hasContent(upload.file.name)}
                  elementToFocus={() => button.current}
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
          <p
            className={cn(
              "text-[13px] text-muted-foreground",
              !isOver && "pointer-coarse:hidden"
            )}
          >
            {isOver
              ? text.dropNow[source]
              : text.dropHint(formatSize(maxAttachmentBytes, language))}
          </p>
          <p role="status" className="sr-only">
            {announcement}
          </p>
        </div>
      </TitledSection>
    </div>
  )
}
