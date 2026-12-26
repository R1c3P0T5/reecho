import { cn } from "cn"

import type { Attachment } from "@/api"
import { DownloadLink } from "@/components/download-link"
import { ShowAll } from "@/components/show-all"
import { VersionByline } from "@/components/version-byline"
import { useShortened } from "@/hooks/use-shortened"
import { useText } from "@/i18n/language"

const mostShown = 5

/** The versions before the current one, the newest first. */
export function EarlierVersions({
  id,
  attachment,
  keepsActionPlace = false,
}: {
  id: string
  attachment: Attachment
  /** Keeps the downloads below that of the file, which has an action after it. */
  keepsActionPlace?: boolean
}) {
  const text = useText().attachments
  const { shown, toggle } = useShortened(
    attachment.versions.slice(0, -1).reverse(),
    mostShown
  )
  return (
    <div id={id} className="mt-1 flex flex-col gap-2 border-l pl-3">
      <ul className="flex flex-col gap-2">
        {shown.map((version) => (
          <li key={version.version} className="flex flex-col gap-1">
            <div
              className={cn(
                "flex items-start justify-between gap-2",
                // The action of the file and the gap before it.
                keepsActionPlace && "pr-10 max-md:pr-13"
              )}
            >
              <p className="font-medium">
                {text.versionNumber(version.version)}
              </p>
              <DownloadLink
                attachmentId={attachment.id}
                name={attachment.name}
                version={version.version}
              />
            </div>
            <VersionByline name={attachment.name} version={version} />
          </li>
        ))}
      </ul>
      {toggle && <ShowAll {...toggle} />}
    </div>
  )
}
