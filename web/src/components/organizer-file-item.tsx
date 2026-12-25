import { ChevronDownIcon } from "lucide-react"
import { useId, useState } from "react"

import type { Attachment } from "@/api"
import { DownloadLink } from "@/components/download-link"
import { EarlierVersions } from "@/components/earlier-versions"
import { FileName } from "@/components/file-name"
import { NotStoredNote } from "@/components/not-stored-note"
import { Button } from "@/components/ui/button"
import { VersionByline } from "@/components/version-byline"
import { formatSize } from "@/i18n/format-size"
import { useLanguage, useText } from "@/i18n/language"

type Props = {
  attachment: Attachment
  syncReadsFiles: boolean
}

/** A file of the organizers on one line, and who uploaded its versions on request. */
export function OrganizerFileItem({ attachment, syncReadsFiles }: Props) {
  const { language } = useLanguage()
  const text = useText().attachments
  const nameId = useId()
  const detailsId = useId()
  const [showsDetails, setShowsDetails] = useState(false)
  const { id, name, versions, not_stored_reason } = attachment
  const current = versions.at(-1)

  return (
    <li className="flex flex-col gap-1 py-1.5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span id={nameId} className="flex min-w-40 flex-1">
          <FileName>{name}</FileName>
        </span>
        {current && (
          <div className="ml-auto flex items-center gap-3">
            {/* The opened version states it. */}
            {!showsDetails && (
              <span className="supporting-text text-muted-foreground tabular-nums">
                {formatSize(current.size, language)}
              </span>
            )}
            <Button
              variant="ghost"
              size="sm"
              aria-describedby={nameId}
              aria-expanded={showsDetails}
              aria-controls={showsDetails ? detailsId : undefined}
              className="-mx-2 gap-0.5 px-2 text-muted-foreground aria-expanded:bg-transparent max-md:min-h-10"
              onClick={() => setShowsDetails(!showsDetails)}
            >
              {text.versionNumber(current.version)}
              <ChevronDownIcon
                data-icon="inline-end"
                className="in-aria-expanded:rotate-180"
              />
            </Button>
            <DownloadLink
              attachmentId={id}
              name={name}
              version={current.version}
            />
          </div>
        )}
      </div>
      {not_stored_reason && (
        <NotStoredNote
          reason={not_stored_reason}
          hasOlder={Boolean(current)}
          syncReadsFiles={syncReadsFiles}
        />
      )}
      {current && showsDetails && (
        <div id={detailsId}>
          <VersionByline name={name} version={current} />
          {versions.length > 1 && (
            <EarlierVersions
              id={`${detailsId}-earlier`}
              attachment={attachment}
            />
          )}
        </div>
      )}
    </li>
  )
}
