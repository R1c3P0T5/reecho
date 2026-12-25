import { type Attachment, getAttachmentText } from "@/api"
import { FailureMessage } from "@/components/failure-message"
import { Button } from "@/components/ui/button"
import { useEditTarget } from "@/hooks/use-edit-target"
import { useSubmit } from "@/hooks/use-submit"
import { useText } from "@/i18n/language"
import { insertParagraphs } from "@/markdown-edits"
import { visibleText } from "@/visible-text"
import { fileCode } from "@/writeup-reference"

type Props = { file: Pick<Attachment, "id" | "name">; version: number }

/** Copies a script into the text. */
export function InsertFileContent({ file: { id, name }, version }: Props) {
  const text = useText().writeup
  const applyEdit = useEditTarget()
  const { submit, failure, pending } = useSubmit(async () => {
    const content = await getAttachmentText(id, version)
    applyEdit(insertParagraphs(fileCode(name, content)))
  })
  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        aria-label={text.insertContentOf(visibleText(name))}
        aria-disabled={pending}
        className="shrink-0 max-md:min-h-10"
        onClick={submit}
      >
        {text.insertContent}
      </Button>
      {failure && (
        <div className="order-last w-full">
          <FailureMessage failure={failure} />
        </div>
      )}
    </>
  )
}
