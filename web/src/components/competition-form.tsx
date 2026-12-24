import { Form } from "@base-ui/react/form"
import { useState } from "react"

import type { CompetitionDetails } from "@/api"
import { DateTimeField } from "@/components/date-time-field"
import { DialogActions } from "@/components/dialog-actions"
import { FailureMessage } from "@/components/failure-message"
import { HandleField } from "@/components/handle-field"
import { NameField } from "@/components/name-field"
import { isHandle } from "@/handle"
import { useFieldErrors } from "@/hooks/use-field-errors"
import { useSubmit } from "@/hooks/use-submit"
import { useText } from "@/i18n/language"
import { readDateTime, writeDateTime } from "@/local-date-time"

type Values = { name: string; handle: string; starts: string; ends: string }

type Props = {
  details?: CompetitionDetails
  submitLabel: string
  pendingLabel: string
  onSubmit: (details: CompetitionDetails) => Promise<void>
}

/** Keeps an unchanged time exact: its text lacks the seconds and the UTC offset. */
function toServerTime(entered = "", original: string | null = null) {
  if (original && entered === writeDateTime(new Date(original))) return original
  return readDateTime(entered)?.toISOString() ?? null
}

function suggestHandle(name: string) {
  const handle = name
    .toLowerCase()
    .replace(/[^\w.]+/g, "-")
    .replace(/^-/, "")
    .slice(0, 32)
    .replace(/-$/, "")
  return isHandle(handle) ? handle : ""
}

export function CompetitionForm({
  details,
  submitLabel,
  pendingLabel,
  onSubmit,
}: Props) {
  const text = useText()
  const [name, setName] = useState("")
  const [enteredHandle, setEnteredHandle] = useState(details?.handle)
  const { submit, failure, pending } = useSubmit<Values>(
    ({ name, handle, starts, ends }) =>
      onSubmit({
        name,
        handle,
        starts_at: toServerTime(starts, details?.starts_at),
        ends_at: toServerTime(ends, details?.ends_at),
      })
  )
  const fieldErrors = useFieldErrors(failure, {
    invalid_title: "name",
    invalid_handle: "handle",
    handle_taken: "handle",
    invalid_times: "ends",
  })

  function validateEnd(ends: string, { starts }: Partial<Values>) {
    const start = toServerTime(starts, details?.starts_at)
    const end = toServerTime(ends, details?.ends_at)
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
        defaultValue={details?.name}
        onChange={setName}
      />
      <HandleField
        handle={enteredHandle ?? suggestHandle(name)}
        hint={text.handleRule}
        onChange={setEnteredHandle}
      />
      <DateTimeField
        name="starts"
        label={text.starts}
        defaultValue={details?.starts_at ?? null}
      />
      <DateTimeField
        name="ends"
        label={text.ends}
        defaultValue={details?.ends_at ?? null}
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
