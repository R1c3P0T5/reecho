import { Form } from "@base-ui/react/form"

import { type Finding, type FindingDetails, maxFindingBodyBytes } from "@/api"
import { BasedOnField } from "@/components/based-on-field"
import { DialogActions } from "@/components/dialog-actions"
import { FailureMessage } from "@/components/failure-message"
import { FormField } from "@/components/form-field"
import { FormFields } from "@/components/form-fields"
import { MarkdownField } from "@/components/markdown-field"
import { Input } from "@/components/ui/input"
import { useFieldErrors } from "@/hooks/use-field-errors"
import { useSubmit } from "@/hooks/use-submit"
import { useText } from "@/i18n/language"

type Values = { title?: string; body?: string; based_on?: string[] }

type Props = {
  /** What the fields start with. */
  details?: Partial<FindingDetails>
  /** The findings that it can build on. */
  earlier: Finding[]
  submitLabel: string
  pendingLabel: string
  onChange: (changes: Partial<FindingDetails>) => void
  onSubmit: (details: FindingDetails) => Promise<void>
}

export function FindingForm({
  details,
  earlier,
  submitLabel,
  pendingLabel,
  onChange,
  onSubmit,
}: Props) {
  const text = useText()
  const { submit, failure, pending } = useSubmit<Values>(
    ({ title = "", body = "", based_on = [] }) =>
      onSubmit({ title: title.trim(), body, based_on: based_on.map(Number) })
  )
  const fieldErrors = useFieldErrors(failure, {
    invalid_finding_title: "title",
    invalid_finding_body: "body",
    invalid_based_on: "based_on",
  })
  return (
    <Form<Values>
      errors={fieldErrors}
      onFormSubmit={submit}
      className="flex flex-col gap-4"
    >
      <FormFields pending={pending}>
        <FormField
          name="title"
          label={text.findingTitle}
          hint={text.findingTitleHint}
          validate={(title) =>
            String(title).trim() ? null : text.findingTitleMissing
          }
        >
          <Input
            defaultValue={details?.title}
            onChange={({ target }) => onChange({ title: target.value })}
            autoComplete="off"
            aria-required
            className="h-9"
          />
        </FormField>
        <MarkdownField
          name="body"
          label={text.findingBody}
          defaultValue={details?.body}
          maxBytes={maxFindingBodyBytes}
          headingsBelow={3}
          onChange={(body) => onChange({ body })}
        />
        {earlier.length > 0 && (
          <BasedOnField
            findings={earlier}
            hint={text.basedOnHint}
            defaultValue={details?.based_on}
            onChange={(based_on) => onChange({ based_on })}
          />
        )}
      </FormFields>
      {failure && !fieldErrors && !pending && (
        <FailureMessage failure={failure} />
      )}
      <DialogActions
        submitLabel={submitLabel}
        pendingLabel={pendingLabel}
        pending={pending}
      />
    </Form>
  )
}
