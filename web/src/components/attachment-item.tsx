import { ChevronDownIcon } from "lucide-react"
import { type ReactNode, type Ref, useId, useState } from "react"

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
  /** What else can be done with the file, after its download. False keeps its place free. */
  action?: ReactNode
  /** Why the action failed. */
  notice?: ReactNode
  id?: string
  ref?: Ref<HTMLLIElement>
}

/** A file with its newest content here, and the earlier content on request. */
export function AttachmentItem({
  attachment,
  syncReadsFiles,
  action,
  notice,
  id: rowId,
  ref,
}: Props) {
  const text = useText().attachments
  const earlierId = useId()
  const [showsEarlier, setShowsEarlier] = useState(false)
  const { id, name, versions, not_stored_reason } = attachment
  const current = versions.at(-1)

  return (
    <li
      ref={ref}
      id={rowId}
      // Focused when the file is restored.
      tabIndex={rowId ? -1 : undefined}
      className="flex flex-col gap-1 rounded-sm py-2 outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="flex items-start justify-between gap-2">
        <FileName>{name}</FileName>
        {current && (
          // Apart, so that a click for one does not hit the other.
          <div className="flex shrink-0 gap-3">
            <DownloadLink
              attachmentId={id}
              name={name}
              version={current.version}
            />
            {action !== undefined && (
              <div className="flex w-7 max-md:w-10">{action}</div>
            )}
          </div>
        )}
      </div>
      {current && (
        <VersionByline name={name} version={current}>
          {versions.length > 1 && (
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
      {notice}
      {showsEarlier && (
        <EarlierVersions
          id={earlierId}
          attachment={attachment}
          keepsActionPlace={action !== undefined}
        />
      )}
    </li>
  )
}
