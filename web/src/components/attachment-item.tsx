import { ChevronDownIcon } from "lucide-react"
import { useId, useState } from "react"

import type { Attachment } from "@/api"
import { DownloadLink } from "@/components/download-link"
import { EarlierVersions } from "@/components/earlier-versions"
import { FileName } from "@/components/file-name"
import { NotStoredNote } from "@/components/not-stored-note"
import { Button } from "@/components/ui/button"
import { VersionByline } from "@/components/version-byline"
import { useText } from "@/i18n/language"

type Props = {
  attachment: Attachment
  syncReadsFiles: boolean
}

/** A file with its newest content here, and the earlier content on request. */
export function AttachmentItem({ attachment, syncReadsFiles }: Props) {
  const text = useText().attachments
  const earlierId = useId()
  const [showsEarlier, setShowsEarlier] = useState(false)
  const { id, name, versions, not_stored_reason } = attachment
  const current = versions.at(-1)

  return (
    <li className="flex flex-col gap-1 py-2">
      <div className="flex items-start justify-between gap-2">
        <FileName>{name}</FileName>
        {current && (
          <DownloadLink
            attachmentId={id}
            name={name}
            version={current.version}
          />
        )}
      </div>
      {current && (
        <VersionByline name={name} version={current}>
          {versions.length === 1 ? (
            <span>{text.versions(1)}</span>
          ) : (
            <Button
              variant="ghost"
              size="sm"
              aria-expanded={showsEarlier}
              aria-controls={showsEarlier ? earlierId : undefined}
              className="-mx-1 h-5 gap-0.5 px-1 aria-expanded:bg-transparent max-md:-my-1.5 max-md:h-8"
              onClick={() => setShowsEarlier(!showsEarlier)}
            >
              {text.versions(versions.length)}
              <ChevronDownIcon
                data-icon="inline-end"
                className="in-aria-expanded:rotate-180"
              />
            </Button>
          )}
        </VersionByline>
      )}
      {not_stored_reason && (
        <NotStoredNote
          reason={not_stored_reason}
          hasOlder={Boolean(current)}
          syncReadsFiles={syncReadsFiles}
        />
      )}
      {showsEarlier && (
        <EarlierVersions id={earlierId} attachment={attachment} />
      )}
    </li>
  )
}
