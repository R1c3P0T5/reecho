import { cn } from "cn"
import {
  type ClipboardEvent,
  type ReactNode,
  useContext,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react"

import type { FullChallenge } from "@/api"
import { DeletedChallenge } from "@/components/challenge-fieldset"
import { MissingFiles } from "@/components/missing-files"
import { UploadButton } from "@/components/upload-button"
import { UploadItem } from "@/components/upload-item"
import { WriteupImportQuestion } from "@/components/writeup-import-question"
import { droppedFiles } from "@/dropped-files"
import { useEditTarget } from "@/hooks/use-edit-target"
import { filesOf, useFileDrop } from "@/hooks/use-file-drop"
import { useRefuseStrayDrops } from "@/hooks/use-refuse-stray-drops"
import { useUploads } from "@/hooks/use-uploads"
import { useViewer } from "@/hooks/use-viewer"
import { useWriteupImport } from "@/hooks/use-writeup-import"
import { useText } from "@/i18n/language"
import { insertInline } from "@/markdown-edits"
import { onlyNamesFiles, withFreeNames } from "@/pasted-files"
import { shortcutName } from "@/shortcut"
import {
  addUploads,
  onUploadSent,
  type PickedFile,
  showUploadsOf,
} from "@/uploads"
import { visibleText } from "@/visible-text"
import { missingAddresses } from "@/writeup-import"
import { fileReferences } from "@/writeup-reference"

type Props = {
  challenge: FullChallenge
  /** While a save runs, the text cannot change. */
  isSaving: boolean
  /** The text of the editor. */
  markdown: string
  /** The text may still change until this is over. */
  onImport: (running: Promise<void>) => void
  /** The editor. */
  children: ReactNode
}

/**
 * Uploads files that are pasted, dropped or chosen for the editor, and names them in the text.
 * A Markdown file with its pictures is imported as text.
 */
export function WriteupUploads({
  challenge,
  isSaving,
  markdown,
  onImport,
  children,
}: Props) {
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

  const imports = useWriteupImport({
    challenge,
    markdown,
    onAttach: add,
    onImport,
  })
  const chooseButton = useRef<HTMLButtonElement>(null)
  const textarea = () => area.current?.querySelector("textarea") ?? null
  const written = useDeferredValue(markdown)
  const teamNames = [
    ...challenge.attachments
      .filter(({ source }) => source === "team")
      .map(({ name }) => name),
    ...uploads.map(({ file }) => file.name),
  ].join("\n")
  const missing = useMemo(
    () => missingAddresses(written, teamNames.split("\n")),
    [written, teamNames]
  )

  function paste(event: ClipboardEvent) {
    const { clipboardData } = event
    const files = filesOf(clipboardData)
    if (files.length === 0 || isDisabled) return
    // Text that was copied from an office program comes with a picture of itself.
    const copied = clipboardData.getData("text/plain")
    if (copied && !onlyNamesFiles(copied, files)) return
    event.preventDefault()
    droppedFiles(clipboardData).then((dropped) =>
      imports.receive(dropped, true)
    )
  }

  const { isOver, handlers } = useFileDrop(
    (data) => droppedFiles(data).then((dropped) => imports.receive(dropped)),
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
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="supporting-text text-muted-foreground">
          {isOver
            ? text.writeup.dropNow
            : text.writeup.pasteHint(shortcutName("V"))}
        </p>
        {!isDisabled && (
          <UploadButton
            ref={chooseButton}
            size="sm"
            label={text.writeup.import.chooseFiles}
            name={text.writeup.import.chooseFiles}
            onFiles={(picked) =>
              imports.receive(
                picked.map(({ file }) => ({ path: file.name, file }))
              )
            }
          />
        )}
      </div>
      <div role="status" className="supporting-text empty:hidden">
        {imports.notes.map((each) => (
          <p key={each} className="wrap-anywhere">
            {each}
          </p>
        ))}
      </div>
      <MissingFiles addresses={missing} />
      {uploads.length > 0 && (
        <ul className="divide-y border-y">
          {uploads.map((upload) => (
            <UploadItem
              key={upload.id}
              upload={upload}
              isNewVersion={false}
              elementToFocus={textarea}
            />
          ))}
        </ul>
      )}
      <WriteupImportQuestion
        question={imports.question}
        onChoose={imports.choose}
        elementToFocus={textarea}
      />
      <p role="status" className="sr-only">
        {announcement}
      </p>
    </div>
  )
}
