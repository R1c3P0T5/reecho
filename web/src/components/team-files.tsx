import { cn } from "cn"
import { useContext, useRef, useState } from "react"

import { type FullChallenge, maxAttachmentBytes } from "@/api"
import { AttachmentList } from "@/components/attachment-list"
import {
  ChallengeFieldset,
  DeletedChallenge,
} from "@/components/challenge-fieldset"
import { DeletedFiles } from "@/components/deleted-files"
import { TeamFileItem } from "@/components/team-file-item"
import { TitledSection } from "@/components/titled-section"
import { UploadButton } from "@/components/upload-button"
import { filesOf, useFileDrop } from "@/hooks/use-file-drop"
import { teamFilesHeadingId } from "@/hooks/use-item-to-focus"
import { useViewer } from "@/hooks/use-viewer"
import { formatSize } from "@/i18n/format-size"
import { useLanguage, useText } from "@/i18n/language"
import { liveTeamFiles } from "@/team-file-names"
import { addUploads, type PickedFile } from "@/uploads"

type Props = {
  challenge: FullChallenge
  /** Asks for the challenge again, whose files are others now. */
  onChanged: () => Promise<void>
}

/** The files of the team, which the page takes as they come. */
export function TeamFiles({ challenge, onChanged }: Props) {
  const { language } = useLanguage()
  const text = useText().attachments
  const viewer = useViewer()
  const button = useRef<HTMLButtonElement>(null)
  const [justDeleted, setJustDeleted] = useState<string>()
  async function showDeleted(attachmentId: string) {
    setJustDeleted(attachmentId)
    await onChanged()
  }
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
  const hasFiles = liveTeamFiles(challenge).length > 0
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
        headingId={teamFilesHeadingId}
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
          onUploaded={onChanged}
          renderItem={(attachment, syncReadsFiles) => (
            <TeamFileItem
              attachment={attachment}
              syncReadsFiles={syncReadsFiles}
              onDeleted={showDeleted}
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
        <DeletedFiles
          challenge={challenge}
          justDeleted={justDeleted}
          onShown={() => setJustDeleted(undefined)}
          onChanged={onChanged}
        />
      </TitledSection>
    </div>
  )
}
