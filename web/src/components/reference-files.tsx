import type { Attachment, AttachmentSource } from "@/api"
import { FileName } from "@/components/file-name"
import { InsertButton } from "@/components/insert-button"
import { InsertFileContent } from "@/components/insert-file-content"
import { ShowAll } from "@/components/show-all"
import { TitledSection } from "@/components/titled-section"
import { useShortened } from "@/hooks/use-shortened"
import { useText } from "@/i18n/language"
import { inlineCode, insertInline } from "@/markdown-edits"
import { visibleText } from "@/visible-text"
import { fileLink, filePicture } from "@/writeup-reference"

const mostShown = 5
/** Half of a writeup. A longer script is better left as a file. */
const maxInsertedBytes = 32 * 1024

type Props = { attachments: Attachment[]; source: AttachmentSource }

export function ReferenceFiles({ attachments, source }: Props) {
  const text = useText().attachments
  const { shown, toggle } = useShortened(
    attachments.filter(
      (attachment) => attachment.source === source && !attachment.deletion
    ),
    mostShown
  )
  if (shown.length === 0) return null
  return (
    <TitledSection title={text.titles[source]}>
      <ul className="divide-y">
        {shown.map((file) => {
          const current = file.versions.at(-1)
          return (
            <li key={file.id} className="flex flex-col gap-1 py-2">
              <FileName>{file.name}</FileName>
              <div className="flex flex-wrap items-center justify-end gap-3">
                {current &&
                  !current.image &&
                  current.size <= maxInsertedBytes && (
                    <InsertFileContent file={file} version={current.version} />
                  )}
                <InsertButton
                  name={visibleText(file.name)}
                  // A text finds the files of the team only.
                  edit={insertInline(
                    source !== "team"
                      ? inlineCode(file.name)
                      : current?.image
                        ? filePicture(file.name)
                        : fileLink(file.name)
                  )}
                />
              </div>
            </li>
          )
        })}
      </ul>
      {toggle && <ShowAll {...toggle} />}
    </TitledSection>
  )
}
