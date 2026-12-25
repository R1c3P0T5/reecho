import { cn } from "cn"
import {
  type ClipboardEvent,
  type ReactNode,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react"

import type { FullChallenge } from "@/api"
import { DeletedChallenge } from "@/components/challenge-fieldset"
import { UploadItem } from "@/components/upload-item"
import { useEditTarget } from "@/hooks/use-edit-target"
import { filesOf, useFileDrop } from "@/hooks/use-file-drop"
import { useRefuseStrayDrops } from "@/hooks/use-refuse-stray-drops"
import { useUploads } from "@/hooks/use-uploads"
import { useViewer } from "@/hooks/use-viewer"
import { useText } from "@/i18n/language"
import { insertInline } from "@/markdown-edits"
import { onlyNamesFiles, withFreeNames } from "@/pasted-files"
import {
  addUploads,
  onUploadSent,
  type PickedFile,
  showUploadsOf,
} from "@/uploads"
import { visibleText } from "@/visible-text"
import { fileReferences } from "@/writeup-reference"

type Props = {
  challenge: FullChallenge
  /** While a save runs, the text cannot change. */
  isSaving: boolean
  /** The editor. */
  children: ReactNode
}

/** Uploads files that are pasted or dropped on the editor, and names them in the text at once. */
export function WriteupUploads({ challenge, isSaving, children }: Props) {
  const text = useText()
  const viewer = useViewer()
  const applyEdit = useEditTarget()
  const area = useRef<HTMLDivElement>(null)
  const isDisabled = useContext(DeletedChallenge) || isSaving
  const uploads = useUploads().filter(
    (upload) => upload.challenge.id === challenge.id && upload.source === "team"
  )
  const [announcement, setAnnouncement] = useState("")
  useRefuseStrayDrops()
  useEffect(() => showUploadsOf(challenge.id), [challenge.id])
  useEffect(
    () =>
      onUploadSent((upload, { attachment, added }) => {
        if (!added || upload.challenge.id !== challenge.id) return
        const { name, versions } = attachment
        setAnnouncement(
          text.attachments.added(visibleText(name), versions.length)
        )
      }),
    [challenge.id, text]
  )

  function add(picked: PickedFile[]) {
    const files = withFreeNames(picked, [
      ...challenge.attachments
        .filter(({ source }) => source === "team")
        .map(({ name }) => name),
      ...uploads.map(({ file }) => file.name),
    ])
    addUploads(
      {
        userId: viewer.id,
        challenge: { id: challenge.id, name: challenge.name },
        source: "team",
      },
      files
    )
    const sent = files.filter(({ isFolder }) => !isFolder)
    if (sent.length === 0) return
    const { markdown, label } = fileReferences(sent.map(({ file }) => file))
    applyEdit(insertInline(markdown, label))
  }

  function paste(event: ClipboardEvent) {
    const { clipboardData } = event
    const files = filesOf(clipboardData)
    if (files.length === 0 || isDisabled) return
    // Text that was copied from an office program comes with a picture of itself.
    const copied = clipboardData.getData("text/plain")
    if (copied && !onlyNamesFiles(copied, files)) return
    event.preventDefault()
    add(files)
  }

  const { isOver, handlers } = useFileDrop(
    (data) => add(filesOf(data)),
    isDisabled
  )

  return (
    <div ref={area} className="flex min-w-0 flex-col gap-2">
      <div
        {...handlers}
        onPaste={paste}
        className={cn(
          "min-w-0 rounded-sm",
          isOver &&
            "outline-2 outline-foreground outline-offset-4 outline-dashed"
        )}
      >
        {children}
      </div>
      <p className="supporting-text text-muted-foreground">
        {isOver ? text.attachments.dropNow.team : text.writeup.pasteHint}
      </p>
      {uploads.length > 0 && (
        <ul className="divide-y border-y">
          {uploads.map((upload) => (
            <UploadItem
              key={upload.id}
              upload={upload}
              isNewVersion={false}
              elementToFocus={() =>
                area.current?.querySelector("textarea") ?? null
              }
            />
          ))}
        </ul>
      )}
      <p role="status" className="sr-only">
        {announcement}
      </p>
    </div>
  )
}
