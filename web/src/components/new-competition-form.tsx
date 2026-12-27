import { Form } from "@base-ui/react/form"
import { useEffect, useRef } from "react"

import type {
  CompetitionDetails,
  CompetitionFormat,
  CompetitionInformation,
  CTFtimeEvent,
} from "@/api"
import {
  type BasicValues,
  basicFieldOfCode,
  CompetitionBasicFields,
  readBasics,
} from "@/components/competition-basic-fields"
import {
  detailFieldOfCode,
  OfferedDetailFields,
} from "@/components/competition-detail-fields"
import { FailureMessage } from "@/components/failure-message"
import { FormActions } from "@/components/form-actions"
import { useFormSubmit } from "@/hooks/use-form-submit"
import { useUnsavedInput } from "@/hooks/use-unsaved-input"
import { useText } from "@/i18n/language"
import { normalizeEntered } from "@/local-date-time"

type Values = BasicValues & {
  format: CompetitionFormat
  weight: string
  website: string
  ctftime: string
  description: string
}

const readDetails = (
  values: Values,
  offered: CTFtimeEvent
): Partial<CompetitionInformation> => {
  const weight = normalizeEntered(values.weight)
  return {
    ...readBasics(values, { ...offered, handle: values.handle }),
    format: values.format,
    weight: weight ? Number(weight) : null,
    website: values.website,
    ctftime_url: values.ctftime,
    description: values.description,
  }
}

const enteredIn = (form: HTMLFormElement | null) =>
  JSON.stringify([...new FormData(form ?? undefined)])

type Props = {
  teamId: string
  /** The event that the form starts from. */
  offered?: CTFtimeEvent
  onSubmit: (details: CompetitionDetails) => Promise<void>
}

/** Asks a new competition for what every one has, and for what its event has. */
export function NewCompetitionForm({ teamId, offered, onSubmit }: Props) {
  const text = useText()
  const form = useRef<HTMLFormElement>(null)
  const started = useRef("")
  useEffect(() => {
    started.current = enteredIn(form.current)
  }, [])
  useUnsavedInput(() => enteredIn(form.current) !== started.current)
  const { submit, pending, fieldErrors, formFailure } = useFormSubmit<Values>(
    (values) =>
      onSubmit({
        ...readBasics(values),
        ...(offered && readDetails(values, offered)),
      }),
    { ...basicFieldOfCode, ...detailFieldOfCode }
  )

  return (
    <Form<Values>
      ref={form}
      errors={fieldErrors}
      onFormSubmit={submit}
      className="flex flex-col gap-4"
    >
      <CompetitionBasicFields teamId={teamId} offered={offered} />
      {offered && <OfferedDetailFields offered={offered} />}
      {formFailure && <FailureMessage failure={formFailure} />}
      <FormActions
        submitLabel={text.create}
        pendingLabel={text.creating}
        pending={pending}
      />
    </Form>
  )
}
