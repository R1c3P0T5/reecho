import { formatSize } from "@/i18n/format-size"
import { useLanguage, useText } from "@/i18n/language"
import type { Upload } from "@/uploads"
import { visibleText } from "@/visible-text"

export function UploadProgress({ upload }: { upload: Upload }) {
  const { language } = useLanguage()
  const text = useText()
  const { file, state, progress } = upload
  const percent = Math.floor(progress * 100)
  return (
    <>
      <p className="flex justify-between gap-3 supporting-text text-muted-foreground tabular-nums">
        <span>
          {state === "waiting"
            ? text.attachments.waiting
            : progress < 1
              ? text.attachments.uploading(percent)
              : text.saving}
        </span>
        <span>{formatSize(file.size, language)}</span>
      </p>
      <progress
        max={100}
        value={percent}
        aria-label={text.attachments.progressOf(visibleText(file.name))}
        className="block h-1 w-full appearance-none overflow-hidden rounded-full border-none bg-secondary [&::-moz-progress-bar]:bg-foreground [&::-webkit-progress-bar]:bg-secondary [&::-webkit-progress-value]:bg-foreground"
      />
    </>
  )
}
