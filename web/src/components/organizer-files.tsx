import type { FullChallenge } from "@/api"
import { AttachmentList } from "@/components/attachment-list"
import { OrganizerFileItem } from "@/components/organizer-file-item"
import { useText } from "@/i18n/language"

type Props = {
  challenge: FullChallenge
  onUploaded: () => Promise<void>
  /** Leaves only the uploads. */
  hidesFiles: boolean
}

/** The files of the organizers, which take no room while there are none. */
export function OrganizerFiles({ challenge, onUploaded, hidesFiles }: Props) {
  const text = useText().attachments
  return (
    // Stays mounted, which follows the uploads and announces them.
    <div className="border-y not-has-[li]:sr-only">
      <AttachmentList
        challenge={challenge}
        source="challenge"
        onUploaded={onUploaded}
        renderItem={(attachment, syncReadsFiles) => (
          <OrganizerFileItem
            attachment={attachment}
            syncReadsFiles={syncReadsFiles}
          />
        )}
        label={text.titles.challenge}
        hidesFiles={hidesFiles}
      />
    </div>
  )
}
