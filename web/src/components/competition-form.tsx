import { Form } from "@base-ui/react/form"

import type { CompetitionDetails } from "@/api"
import { DateTimeField } from "@/components/date-time-field"
import { DialogActions } from "@/components/dialog-actions"
import { FailureMessage } from "@/components/failure-message"
import { NameField } from "@/components/name-field"
import { useFieldErrors } from "@/hooks/use-field-errors"
import { useSubmit } from "@/hooks/use-submit"
import { useText } from "@/i18n/language"
import { readDateTime } from "@/local-date-time"

type Values = { name: string; starts: string; ends: string }

type Props = {
  submitLabel: string
  pendingLabel: string
  onSubmit: (details: CompetitionDetails) => Promise<void>
}

const toServerTime = (entered = "") =>
  readDateTime(entered)?.toISOString() ?? null

export function CompetitionForm({
  submitLabel,
  pendingLabel,
  onSubmit,
}: Props) {
  const text = useText()
  const { submit, failure, pending } = useSubmit<Values>(
    ({ name, starts, ends }) =>
      onSubmit({
        name,
        starts_at: toServerTime(starts),
        ends_at: toServerTime(ends),
      })
  )
  const fieldErrors = useFieldErrors(failure, {
    invalid_title: "name",
    invalid_times: "ends",
  })

  function validateEnd(ends: string, { starts }: Partial<Values>) {
    const start = toServerTime(starts)
    const end = toServerTime(ends)
    const valid = !start || !end || Date.parse(start) < Date.parse(end)
    return valid ? null : text.errors.invalid_times
  }

  return (
    <Form<Values>
      errors={fieldErrors}
      onFormSubmit={submit}
      className="flex flex-col gap-4"
    >
      <NameField
        label={text.competitionName}
        missing={text.competitionNameMissing}
      />
      <DateTimeField name="starts" label={text.starts} defaultValue={null} />
      <DateTimeField
        name="ends"
        label={text.ends}
        defaultValue={null}
        validate={validateEnd}
      />
      <p className="text-pretty text-muted-foreground">
        {text.timesHint(Intl.DateTimeFormat().resolvedOptions().timeZone)}
      </p>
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
