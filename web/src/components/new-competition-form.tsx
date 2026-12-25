import { Form } from "@base-ui/react/form"
import { useRef } from "react"

import type { CompetitionDetails } from "@/api"
import {
  type BasicValues,
  basicFieldOfCode,
  CompetitionBasicFields,
  readBasics,
} from "@/components/competition-basic-fields"
import { DialogActions } from "@/components/dialog-actions"
import { FailureMessage } from "@/components/failure-message"
import { useFormSubmit } from "@/hooks/use-form-submit"
import { useUnsavedInput } from "@/hooks/use-unsaved-input"
import { useText } from "@/i18n/language"

type Props = {
  teamId: string
  onSubmit: (details: CompetitionDetails) => Promise<void>
}

/** Asks a new competition for what every one has. */
export function NewCompetitionForm({ teamId, onSubmit }: Props) {
  const text = useText()
  const form = useRef<HTMLFormElement>(null)
  useUnsavedInput(() => {
    if (!form.current) return false
    return [...new FormData(form.current).values()].some(
      (value) => value !== ""
    )
  })
  const { submit, pending, fieldErrors, formFailure } =
    useFormSubmit<BasicValues>(
      (values) => onSubmit(readBasics(values)),
      basicFieldOfCode
    )

  return (
    <Form<BasicValues>
      ref={form}
      errors={fieldErrors}
      onFormSubmit={submit}
      className="flex flex-col gap-4"
    >
      <CompetitionBasicFields teamId={teamId} />
      {formFailure && <FailureMessage failure={formFailure} />}
      <DialogActions
        submitLabel={text.create}
        pendingLabel={text.creating}
        pending={pending}
      />
    </Form>
  )
}
