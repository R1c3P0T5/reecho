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
import { useText } from "@/i18n/language"

type Props = {
  onSubmit: (details: CompetitionDetails) => Promise<void>
}

/** Asks a new competition for what every one has. */
export function NewCompetitionForm({ onSubmit }: Props) {
  const text = useText()
  const { submit, failure, pending } = useSubmit<BasicValues>((values) =>
    onSubmit(readBasics(values))
  )
  const fieldErrors = useFieldErrors(failure, basicFieldOfCode)

  return (
    <Form<BasicValues>
      errors={fieldErrors}
      onFormSubmit={submit}
      className="flex flex-col gap-4"
    >
      <CompetitionBasicFields />
      {failure && !fieldErrors && !pending && (
        <FailureMessage failure={failure} />
      )}
      <DialogActions
        submitLabel={text.create}
        pendingLabel={text.creating}
        pending={pending}
      />
    </Form>
  )
}
