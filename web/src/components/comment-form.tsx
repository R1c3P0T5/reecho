import { Form } from "@base-ui/react/form"
import { useMemo } from "react"

import { type Challenge, maxCommentBytes } from "@/api"
import { ChallengeFieldset } from "@/components/challenge-fieldset"
import { FailureMessage } from "@/components/failure-message"
import { FormFields } from "@/components/form-fields"
import { MarkdownField } from "@/components/markdown-field"
import { SubmitButton } from "@/components/submit-button"
import { useDraft } from "@/hooks/use-draft"
import { useFieldErrors } from "@/hooks/use-field-errors"
import { useLateReport } from "@/hooks/use-late-failure"
import { useMemberNames } from "@/hooks/use-member-names"
import { useMemberSpecialties } from "@/hooks/use-member-specialties"
import { MentionableNames } from "@/hooks/use-mention-completion"
import { MentionedNames } from "@/hooks/use-mentioned-names"
import { useSubmit } from "@/hooks/use-submit"
import { useViewer } from "@/hooks/use-viewer"
import { useText } from "@/i18n/language"
import { coversCategory } from "@/specialties"

type Props = {
  challenge: Challenge
  /** The number of the finding that the comment is on, if not on the challenge itself. */
  finding?: number
  /** The level of the heading that the comment belongs to. */
  headingsBelow: number
  onSubmit: (text: string) => Promise<void>
  /** The draft is gone by now. */
  onSent?: () => void
}

export function CommentForm({
  challenge,
  finding,
  headingsBelow,
  onSubmit,
  onSent,
}: Props) {
  const text = useText()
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
      onSent?.()
    }
  )
  const fieldErrors = useFieldErrors(failure, {
    invalid_comment: "text",
    too_many_mentions: "text",
  })
  const members = useMemberNames()
  const { id: viewerId } = useViewer()
  // What the preview marks, which the server tells for a sent comment.
  const names = useMemo(() => [...members.values()], [members])
  const specialties = useMemberSpecialties()
  const { category } = challenge
  const mentionable = useMemo(() => {
    // A mention of oneself notifies nobody.
    const others = [...members].filter(([id]) => id !== viewerId)
    const suited = others.filter(([id]) =>
      coversCategory(specialties.get(id) ?? [], category)
    )
    return {
      names: others.map(([, name]) => name),
      first: new Set(suited.map(([, name]) => name)),
    }
  }, [members, viewerId, specialties, category])

  return (
    <Form<{ text: string }>
      errors={fieldErrors}
      onFormSubmit={submit}
      className="flex flex-col gap-3"
    >
      <FormFields pending={pending}>
        <MentionedNames value={names}>
          <MentionableNames value={mentionable}>
            <MarkdownField
              name="text"
              label={text.yourComment}
              defaultValue={draft.initial.text}
              missing={text.commentMissing}
              maxBytes={maxCommentBytes}
              headingsBelow={headingsBelow}
              onChange={(text) => draft.keep({ text })}
            />
          </MentionableNames>
        </MentionedNames>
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
