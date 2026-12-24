import { Form } from "@base-ui/react/form"

import { DialogActions } from "@/components/dialog-actions"
import { FailureMessage } from "@/components/failure-message"
import { NameField } from "@/components/name-field"
import { useFieldErrors } from "@/hooks/use-field-errors"
import { useSubmit } from "@/hooks/use-submit"
import { useText } from "@/i18n/language"

type Props = {
  currentName?: string
  submitLabel: string
  pendingLabel: string
  onSubmit: (name: string) => Promise<void>
}

export function TeamNameForm({
  currentName,
  submitLabel,
  pendingLabel,
  onSubmit,
}: Props) {
  const text = useText()
  const { submit, failure, pending } = useSubmit<{ name: string }>(({ name }) =>
    onSubmit(name)
  )
  const fieldErrors = useFieldErrors(failure, { invalid_title: "name" })
  return (
    <Form<{ name: string }>
      errors={fieldErrors}
      onFormSubmit={submit}
      className="flex flex-col gap-4"
    >
      <NameField
        label={text.teamName}
        missing={text.teamNameMissing}
        defaultValue={currentName}
      />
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
