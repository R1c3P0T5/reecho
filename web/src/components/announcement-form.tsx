import { Form } from "@base-ui/react/form"
import { useEffect } from "react"

import {
  type AnnouncementDetails,
  maxAnnouncementBytes,
  maxAnnouncementTitleLength,
} from "@/api"
import { FailureMessage } from "@/components/failure-message"
import { FormActions } from "@/components/form-actions"
import { FormField } from "@/components/form-field"
import { FormFields } from "@/components/form-fields"
import { LinkedChallengesField } from "@/components/linked-challenges-field"
import { MarkdownField } from "@/components/markdown-field"
import { Input } from "@/components/ui/input"
import { announcementFields, hasChanges } from "@/edits"
import { useAnnouncementFields } from "@/hooks/use-announcement-fields"
import { useBoardChallenges } from "@/hooks/use-board-challenges"
import { useFormSubmit } from "@/hooks/use-form-submit"
import { useUnsavedInput } from "@/hooks/use-unsaved-input"
import { useText } from "@/i18n/language"

type Props = {
  /** What the fields start with. */
  initial: AnnouncementDetails
  /** What the server has. */
  saved: AnnouncementDetails
  submitLabel: string
  pendingLabel: string
  onChange?: (details: AnnouncementDetails) => void
  onDiscard?: () => void
  onSubmit: (details: AnnouncementDetails) => Promise<void>
}

export function AnnouncementForm({
  initial,
  saved,
  submitLabel,
  pendingLabel,
  onChange,
  onDiscard,
  onSubmit,
}: Props) {
  const text = useText()
  const challenges = useBoardChallenges()
  const { details, setTitle, setText, choose } = useAnnouncementFields(
    challenges,
    initial
  )
  const { submit, pending, fieldErrors, formFailure } = useFormSubmit<unknown>(
    () => onSubmit(details),
    {
      invalid_announcement_title: "title",
      invalid_announcement: "text",
      challenge_not_found: "challenges",
    }
  )
  useUnsavedInput(
    () => hasChanges(announcementFields, saved, details),
    onDiscard
  )
  // biome-ignore lint/correctness/useExhaustiveDependencies: only a changed field is news
  useEffect(
    () => onChange?.(details),
    [details.title, details.text, details.challenges.join()]
  )
  return (
    <Form
      errors={fieldErrors}
      onFormSubmit={submit}
      className="flex flex-col gap-4"
    >
      <FormFields pending={pending}>
        <FormField name="title" label={text.announcements.titleLabel}>
          <Input
            defaultValue={initial.title}
            onChange={({ target }) => setTitle(target.value)}
            maxLength={maxAnnouncementTitleLength}
            autoComplete="off"
            className="h-9"
          />
        </FormField>
        <MarkdownField
          name="text"
          label={text.announcements.text}
          defaultValue={initial.text}
          missing={text.announcements.missing}
          maxBytes={maxAnnouncementBytes}
          headingsBelow={2}
          onChange={setText}
        />
        {challenges.length > 0 && (
          <LinkedChallengesField
            hint={text.announcements.challengesHint}
            challenges={challenges}
            value={details.challenges}
            onChange={choose}
          />
        )}
      </FormFields>
      {formFailure && <FailureMessage failure={formFailure} />}
      <FormActions
        submitLabel={submitLabel}
        pendingLabel={pendingLabel}
        pending={pending}
      />
    </Form>
  )
}
