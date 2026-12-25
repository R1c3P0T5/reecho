import { cn } from "cn"
import { useId, useRef } from "react"

import { type Attachment, maxAttachmentBytes } from "@/api"
import { FileName } from "@/components/file-name"
import { Button } from "@/components/ui/button"
import { UploadButton } from "@/components/upload-button"
import { filesOf, useFileDrop } from "@/hooks/use-file-drop"
import { useRefuseStrayDrops } from "@/hooks/use-refuse-stray-drops"
import { describeUploadFailure } from "@/i18n/describe-upload-failure"
import { formatSize } from "@/i18n/format-size"
import { useLanguage, useText } from "@/i18n/language"
import { type PickedFile, refusalBeforeSending } from "@/uploads"
import { visibleText } from "@/visible-text"

type Props = {
  /** Those of the organizers that the challenge has. */
  attachments: Attachment[]
  /** Those that saving uploads. */
  files: PickedFile[]
  onChange: (files: PickedFile[]) => void
  /** Whether a file with content can get another version here. CTFd gives those of its challenges. */
  takesVersions: boolean
}

const nameOf = ({ file }: PickedFile) => file.name.trim()

/** A file of another name, as a new version of an attachment. */
const asVersionOf = (name: string, { file, isFolder }: PickedFile) => ({
  file: new File([file], name, { type: file.type }),
  isFolder,
})

export function OrganizerFilesField({
  attachments,
  files,
  onChange,
  takesVersions,
}: Props) {
  const { language } = useLanguage()
  const text = useText()
  const words = text.attachments
  const labelId = useId()
  const addButton = useRef<HTMLButtonElement>(null)
  // A later file of a name takes the place of an earlier one.
  const add = (picked: PickedFile[]) =>
    onChange([
      ...files.filter(
        (each) => !picked.some((p) => nameOf(p) === nameOf(each))
      ),
      ...picked,
    ])
  const { isOver, handlers } = useFileDrop((data) => add(filesOf(data)), false)
  useRefuseStrayDrops()
  const remove = (removed: PickedFile) => {
    addButton.current?.focus()
    onChange(files.filter((each) => each !== removed))
  }
  const added = files.filter(
    (picked) => !attachments.some(({ name }) => name === nameOf(picked))
  )

  function describe(picked: PickedFile) {
    const failure = refusalBeforeSending(picked)
    return failure ? (
      <p role="alert" className="text-destructive">
        {describeUploadFailure(failure, text)}
      </p>
    ) : (
      <p className="supporting-text text-muted-foreground">
        {formatSize(picked.file.size, language)}
      </p>
    )
  }

  return (
    // Dropping is another way to do what the buttons do.
    <fieldset
      {...handlers}
      aria-labelledby={labelId}
      className={cn(
        "flex min-w-0 flex-col gap-2 rounded-sm",
        isOver && "outline-2 outline-foreground outline-offset-4 outline-dashed"
      )}
    >
      <p id={labelId} className="font-medium">
        {words.titles.challenge}
      </p>
      {(attachments.length > 0 || added.length > 0) && (
        <ul className="divide-y">
          {attachments.map(({ id, name, versions }) => {
            const picked = files.find((each) => nameOf(each) === name)
            const offersChoice = takesVersions || versions.length === 0
            return (
              <li
                key={id}
                className="flex items-start justify-between gap-2 py-1.5"
              >
                <div className="min-w-0">
                  <FileName>{name}</FileName>
                  {picked && (
                    <>
                      <p className="supporting-text text-muted-foreground">
                        {words.onSave}
                      </p>
                      {describe(picked)}
                    </>
                  )}
                </div>
                {picked ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={words.undoNamed(visibleText(name))}
                    onClick={() => remove(picked)}
                  >
                    {text.undo}
                  </Button>
                ) : (
                  offersChoice && (
                    <VersionButton
                      label={
                        versions.length > 0
                          ? words.newVersion
                          : words.chooseFile
                      }
                      name={visibleText(name)}
                      onFile={(file) => add([asVersionOf(name, file)])}
                    />
                  )
                )}
              </li>
            )
          })}
          {added.map((picked) => (
            <li
              key={nameOf(picked)}
              className="flex items-start justify-between gap-2 py-1.5"
            >
              <div className="min-w-0">
                <FileName>{picked.file.name}</FileName>
                {describe(picked)}
              </div>
              <Button
                variant="ghost"
                size="sm"
                aria-label={words.removeNamed(visibleText(nameOf(picked)))}
                onClick={() => remove(picked)}
              >
                {words.remove}
              </Button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <UploadButton
          ref={addButton}
          label={words.addFiles}
          name={words.addFiles}
          onFiles={add}
        />
        <span className="supporting-text text-muted-foreground">
          {isOver
            ? words.dropNow.challenge
            : words.dropHint(formatSize(maxAttachmentBytes, language))}
        </span>
      </div>
    </fieldset>
  )
}

type VersionButtonProps = {
  label: string
  /** The file that gets the version. */
  name: string
  onFile: (file: PickedFile) => void
}

function VersionButton({ label, name, onFile }: VersionButtonProps) {
  const button = useRef<HTMLButtonElement>(null)
  return (
    <UploadButton
      ref={button}
      label={label}
      name={`${label}: ${name}`}
      onFiles={([file]) => file && onFile(file)}
    />
  )
}
