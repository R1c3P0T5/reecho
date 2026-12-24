import { Form } from "@base-ui/react/form"
import { useEffect, useRef } from "react"

import { maxCommentBytes } from "@/api"
import { ChallengeFieldset } from "@/components/challenge-fieldset"
import { FailureMessage } from "@/components/failure-message"
import { FormFields } from "@/components/form-fields"
import { MarkdownField } from "@/components/markdown-field"
import { SubmitButton } from "@/components/submit-button"
import { useDraft } from "@/hooks/use-draft"
import { useFieldErrors } from "@/hooks/use-field-errors"
import { useSubmit } from "@/hooks/use-submit"
import { useText } from "@/i18n/language"

type Props = {
  /** Names what the comment is on, for the draft. */
  subject: string
  /** The level of the heading that the comment belongs to. */
  headingsBelow: number
  onSubmit: (text: string) => Promise<void>
}

/** Takes the focus when it appears. */
export function CommentForm({ subject, headingsBelow, onSubmit }: Props) {
  const text = useText()
  const form = useRef<HTMLFormElement>(null)
  const draft = useDraft<{ text: string }>(subject)
  const { submit, failure, pending } = useSubmit<{ text: string }>(
    async (values) => {
      await onSubmit(values.text)
      draft.forget()
    }
  )
  const fieldErrors = useFieldErrors(failure, { invalid_comment: "text" })

  useEffect(() => {
    form.current?.querySelector("textarea")?.focus()
  }, [])

  return (
    <Form<{ text: string }>
      ref={form}
      errors={fieldErrors}
      onFormSubmit={submit}
      className="flex flex-col gap-3"
    >
      <FormFields pending={pending}>
        <MarkdownField
          name="text"
          label={text.yourComment}
          defaultValue={draft.initial.text}
          missing={text.commentMissing}
          maxBytes={maxCommentBytes}
          headingsBelow={headingsBelow}
          onChange={(text) => draft.keep({ text })}
        />
      </FormFields>
      {failure && !fieldErrors && !pending && (
        <FailureMessage failure={failure} />
      )}
      <ChallengeFieldset className="flex justify-end">
        <SubmitButton
          label={text.send}
          pendingLabel={text.sending}
          pending={pending}
        />
      </ChallengeFieldset>
    </Form>
  )
}
