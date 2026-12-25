import { cn } from "cn"
import { useContext, useRef } from "react"

import { type FullChallenge, maxAttachmentBytes } from "@/api"
import { AttachmentItem } from "@/components/attachment-item"
import { AttachmentList } from "@/components/attachment-list"
import {
  ChallengeFieldset,
  DeletedChallenge,
} from "@/components/challenge-fieldset"
import { TitledSection } from "@/components/titled-section"
import { UploadButton } from "@/components/upload-button"
import { filesOf, useFileDrop } from "@/hooks/use-file-drop"
import { useViewer } from "@/hooks/use-viewer"
import { formatSize } from "@/i18n/format-size"
import { useLanguage, useText } from "@/i18n/language"
import { addUploads, type PickedFile } from "@/uploads"

type Props = {
  challenge: FullChallenge
  onUploaded: () => Promise<void>
}

/** The files of the team, which the page takes as they come. */
export function TeamFiles({ challenge, onUploaded }: Props) {
  const { language } = useLanguage()
  const text = useText().attachments
  const viewer = useViewer()
  const button = useRef<HTMLButtonElement>(null)
  const add = (files: PickedFile[]) =>
    addUploads(
      {
        userId: viewer.id,
        challenge: { id: challenge.id, name: challenge.name },
        source: "team",
      },
      files
    )
  const { isOver, handlers } = useFileDrop(
    (data) => add(filesOf(data)),
    useContext(DeletedChallenge)
  )
  const hasFiles = challenge.attachments.some(({ source }) => source === "team")
  const limit = formatSize(maxAttachmentBytes, language)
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
        title={text.titles.team}
        action={
          <ChallengeFieldset>
            <UploadButton
              ref={button}
              label={text.upload}
              name={text.uploadTo.team}
              size="sm"
              onFiles={add}
            />
          </ChallengeFieldset>
        }
      >
        <AttachmentList
          challenge={challenge}
          source="team"
          onUploaded={onUploaded}
          renderItem={(attachment, syncReadsFiles) => (
            <AttachmentItem
              attachment={attachment}
              syncReadsFiles={syncReadsFiles}
            />
          )}
          elementToFocus={() => button.current}
          className="pt-2"
          hint={
            (hasFiles || isOver) && (
              <p
                className={cn(
                  "supporting-text text-muted-foreground",
                  !isOver && "pointer-coarse:hidden"
                )}
              >
                {isOver ? text.dropNow.team(limit) : text.dropHint(limit)}
              </p>
            )
          }
        />
      </TitledSection>
    </div>
  )
}
