import { Form } from "@base-ui/react/form"

import type { CompetitionDetails } from "@/api"
import {
  type BasicValues,
  basicFieldOfCode,
  CompetitionBasicFields,
  readBasics,
} from "@/components/competition-basic-fields"
import { DialogActions } from "@/components/dialog-actions"
import { FailureMessage } from "@/components/failure-message"
import { useFieldErrors } from "@/hooks/use-field-errors"
import { useSubmit } from "@/hooks/use-submit"

type Props = {
  details?: CompetitionDetails
  submitLabel: string
  pendingLabel: string
  onSubmit: (details: CompetitionDetails) => Promise<void>
}

export function CompetitionForm({
  details,
  submitLabel,
  pendingLabel,
  onSubmit,
}: Props) {
  const { submit, failure, pending } = useSubmit<BasicValues>((values) =>
    onSubmit(readBasics(values, details))
  )
  const fieldErrors = useFieldErrors(failure, basicFieldOfCode)

  return (
    <Form<BasicValues>
      errors={fieldErrors}
      onFormSubmit={submit}
      className="flex flex-col gap-4"
    >
      <CompetitionBasicFields details={details} />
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
