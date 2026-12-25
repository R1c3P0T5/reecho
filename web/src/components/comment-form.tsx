import { Form } from "@base-ui/react/form"
import { useEffect, useRef } from "react"

import { type Challenge, maxCommentBytes } from "@/api"
import { ChallengeFieldset } from "@/components/challenge-fieldset"
import { FailureMessage } from "@/components/failure-message"
import { FormFields } from "@/components/form-fields"
import { MarkdownField } from "@/components/markdown-field"
import { SubmitButton } from "@/components/submit-button"
import { useDraft } from "@/hooks/use-draft"
import { useFieldErrors } from "@/hooks/use-field-errors"
import { useLateReport } from "@/hooks/use-late-failure"
import { useSubmit } from "@/hooks/use-submit"
import { useText } from "@/i18n/language"

type Props = {
  challenge: Challenge
  /** The number of the finding that the comment is on, if not on the challenge itself. */
  finding?: number
  /** The level of the heading that the comment belongs to. */
  headingsBelow: number
  onSubmit: (text: string) => Promise<void>
}

/** Takes the focus when it appears. */
export function CommentForm({
  challenge,
  finding,
  headingsBelow,
  onSubmit,
}: Props) {
  const text = useText()
  const form = useRef<HTMLFormElement>(null)
  const draft = useDraft<{ text: string }>(
    finding ? `${challenge.id} #${finding}` : challenge.id
  )
  const reportLate = useLateReport(challenge, (text) =>
    text.inputKept(
      finding ? text.commentFormOf(`#${finding}`) : text.discussionForm
    )
  )
  const { submit, failure, pending } = useSubmit<{ text: string }>(
    async (values) => {
      await reportLate(onSubmit(values.text), (text) => [
        { label: text.yourComment, value: values.text },
      ])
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
