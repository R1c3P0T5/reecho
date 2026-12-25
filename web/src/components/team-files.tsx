import { cn } from "cn"
import { useContext, useRef } from "react"

import { type FullChallenge, maxAttachmentBytes } from "@/api"
import { AttachmentSection } from "@/components/attachment-section"
import {
  ChallengeFieldset,
  DeletedChallenge,
} from "@/components/challenge-fieldset"
import { UploadButton } from "@/components/upload-button"
import { useFileDrop } from "@/hooks/use-file-drop"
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
  const { isOver, handlers } = useFileDrop(add, useContext(DeletedChallenge))
  return (
    // Dropping is another way to do what the button does.
    <div
      {...handlers}
      className={cn(
        "min-w-0 rounded-sm",
        isOver && "outline-2 outline-foreground outline-offset-4 outline-dashed"
      )}
    >
      <AttachmentSection
        challenge={challenge}
        source="team"
        onUploaded={onUploaded}
        elementToFocus={() => button.current}
        action={
          <ChallengeFieldset>
            <UploadButton
              ref={button}
              label={text.upload}
              name={text.uploadTo.team}
              onFiles={add}
            />
          </ChallengeFieldset>
        }
        hint={
          <p
            className={cn(
              "text-[13px] text-muted-foreground",
              !isOver && "pointer-coarse:hidden"
            )}
          >
            {isOver
              ? text.dropNow.team
              : text.dropHint(formatSize(maxAttachmentBytes, language))}
          </p>
        }
      />
    </div>
  )
}
