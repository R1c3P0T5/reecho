import { DownloadLink } from "@/components/download-link"
import { FileName } from "@/components/file-name"
import { formatSize } from "@/i18n/format-size"
import { useLanguage, useText } from "@/i18n/language"
import type { FileChange } from "@/revision-changes"

/** What happened to a file, with its content to download. */
export function FileChangeItem({ change }: { change: FileChange }) {
  const { language } = useLanguage()
  const text = useText().challengeVersions
  const { file, kind, sizeBefore } = change
  const sizes = [sizeBefore, file.size].flatMap((size) =>
    size === null ? [] : formatSize(size, language)
  )
  return (
    <li className="flex items-start justify-between gap-2">
      <p className="flex min-w-0 flex-wrap items-baseline gap-x-3">
        <FileName>{file.name}</FileName>
        <span className="supporting-text text-muted-foreground tabular-nums">
          {text[kind]}
        </span>
        {sizes.length > 0 && (
          <span className="supporting-text text-muted-foreground tabular-nums">
            {[...new Set(sizes)].join(" → ")}
          </span>
        )}
      </p>
      {file.version !== null && (
        <DownloadLink
          attachmentId={file.attachment}
          name={file.name}
          version={file.version}
        />
      )}
    </li>
  )
}
