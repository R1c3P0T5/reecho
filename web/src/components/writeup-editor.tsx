import { Form } from "@base-ui/react/form"
import { useEffect, useRef, useState } from "react"

import { actorName } from "@/actors"
import {
  type FullChallenge,
  getWriteup,
  maxWriteupBytes,
  type Writeup,
  type WriteupDetails,
} from "@/api"
import { ChallengeFieldset } from "@/components/challenge-fieldset"
import { DiscardQuestion } from "@/components/discard-question"
import { FailureMessage } from "@/components/failure-message"
import { FormFields } from "@/components/form-fields"
import { MarkdownField } from "@/components/markdown-field"
import { SubmitButton } from "@/components/submit-button"
import { Button } from "@/components/ui/button"
import { WriteupConflict } from "@/components/writeup-conflict"
import { WriteupReference } from "@/components/writeup-reference"
import { WriteupUploads } from "@/components/writeup-uploads"
import { hasChanges, writeupFields } from "@/edits"
import { useEdit } from "@/hooks/use-edit"
import { useFormSubmit } from "@/hooks/use-form-submit"
import { useHoldTab } from "@/hooks/use-hold-tab"
import { useIsWide } from "@/hooks/use-is-wide"
import { useLeaveCheck } from "@/hooks/use-leave-check"
import { useUploads } from "@/hooks/use-uploads"
import { useText } from "@/i18n/language"
import { isUnderWay } from "@/uploads"
import { visibleText } from "@/visible-text"
import { writeupDraft } from "@/writeup-draft"
import { writeupPath } from "@/writeup-path"

type Props = {
  challenge: FullChallenge
  /** The version that the server has now. */
  writeup: Writeup
  onSave: (version: number, text: string) => Promise<void>
  onClose: () => void
}

export function WriteupEditor({ challenge, writeup, onSave, onClose }: Props) {
  const text = useText()
  const isWide = useIsWide()
  const form = useRef<HTMLFormElement>(null)
  const { base, details, conflict, save, keep, forget } = useEdit<
    WriteupDetails,
    Writeup
  >({
    pageItem: challenge,
    subject: writeupDraft(challenge.id),
    title: (text) => text.writeup.title,
    item: writeup,
    fields: writeupFields,
    load: () => getWriteup(challenge.id),
    onSave: (version, changes) => onSave(version, changes.text ?? ""),
    draftPage: {
      path: writeupPath(challenge.id),
      // A writeup holds flags, so a notice leads to it and does not show it.
      label: (text) => text.writeup.open,
    },
  })
  const [typed, setTyped] = useState<string>()
  const written = typed ?? details.text
  const hasUnsavedInput = () =>
    hasChanges(writeupFields, base, { text: written })
  useHoldTab(hasUnsavedInput)
  useLeaveCheck({
    subject: "input",
    isHeld: (staysOnPath) => !staysOnPath && !pending && hasUnsavedInput(),
    onLeave: forget,
  })
  const [isClosing, setIsClosing] = useState(false)

  function close() {
    forget()
    onClose()
  }

  const { submit, pending, fieldErrors, formFailure } = useFormSubmit<
    Partial<WriteupDetails>
  >(
    async (entered) => {
      if (await save({ text: entered.text ?? "" })) close()
    },
    { invalid_writeup: "text" }
  )
  const hasConflict = conflict !== undefined
  // A save would drop the text that a running import has yet to insert.
  const [importCount, setImportCount] = useState(0)
  function countImport(running: Promise<void>) {
    setImportCount((count) => count + 1)
    running.finally(() => setImportCount((count) => count - 1))
  }
  // A save would name files that may still fail, on a page that no longer shows them.
  const isUploading = useUploads().some(
    (upload) =>
      upload.challenge.id === challenge.id &&
      upload.source === "team" &&
      isUnderWay(upload)
  )

  // A conflict takes the focus itself.
  useEffect(() => {
    if (!hasConflict) form.current?.querySelector("textarea")?.focus()
  }, [hasConflict])

  return (
    <div className="flex min-w-0 flex-col gap-4">
      {conflict && (
        <WriteupConflict
          key={base.version}
          conflict={conflict}
          present={base}
        />
      )}
      {/* Tells of a save by another without a change to the text under the hands. */}
      <p role="status" className="text-muted-foreground empty:hidden">
        {!pending &&
          writeup.actor &&
          writeup.version > base.version &&
          text.writeup.savedMeanwhile(visibleText(actorName(writeup.actor)))}
      </p>
      <Form<Partial<WriteupDetails>>
        ref={form}
        errors={fieldErrors}
        onFormSubmit={submit}
        className="flex flex-col gap-3"
      >
        <FormFields pending={pending}>
          <WriteupUploads
            challenge={challenge}
            isSaving={pending}
            markdown={written}
            onImport={countImport}
          >
            <div className="**:data-[slot=textarea]:max-h-[70dvh] **:data-[slot=textarea]:min-h-[50dvh]">
              <MarkdownField
                // The field reads its first value only.
                key={base.version}
                name="text"
                label={text.writeup.title}
                defaultValue={details.text}
                missing={text.writeup.missing}
                maxBytes={maxWriteupBytes}
                headingsBelow={1}
                variant="document"
                reference={
                  !isWide && <WriteupReference challenge={challenge} />
                }
                onChange={(next) => {
                  setTyped(next)
                  keep({ text: next })
                }}
              />
            </div>
          </WriteupUploads>
        </FormFields>
        {formFailure && <FailureMessage failure={formFailure} />}
        <div className="flex justify-end gap-2">
          <Button
            variant="outline"
            size="lg"
            className="border-input max-md:min-h-10"
            // What a save has sent cannot be discarded.
            disabled={pending}
            onClick={() => {
              if (hasUnsavedInput()) setIsClosing(true)
              else close()
            }}
          >
            {text.cancel}
          </Button>
          <ChallengeFieldset>
            <SubmitButton
              label={text.save}
              pendingLabel={text.saving}
              pending={pending}
              disabled={isUploading || importCount > 0}
            />
          </ChallengeFieldset>
        </div>
      </Form>
      <DiscardQuestion
        open={isClosing}
        onKeep={() => setIsClosing(false)}
        onDiscard={close}
      />
    </div>
  )
}
