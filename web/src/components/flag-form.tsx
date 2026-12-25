import { Form } from "@base-ui/react/form"
import { useRef } from "react"

import type { FlagDetails, FullChallenge } from "@/api"
import { BasedOnField } from "@/components/based-on-field"
import { DialogActions } from "@/components/dialog-actions"
import { FailureMessage } from "@/components/failure-message"
import { FlagConsequence } from "@/components/flag-consequence"
import { FlagFormatNote } from "@/components/flag-format-note"
import { FormField } from "@/components/form-field"
import { FormFields } from "@/components/form-fields"
import { Input } from "@/components/ui/input"
import { stateAfterSaving } from "@/flags"
import { useFormSubmit } from "@/hooks/use-form-submit"
import { useLateReport } from "@/hooks/use-late-failure"
import { useUnsavedInput } from "@/hooks/use-unsaved-input"
import { useText } from "@/i18n/language"

type Values = { text: string; based_on?: string[] }

type Props = {
  challenge: FullChallenge
  /** The flag format of the competition, or empty. */
  format: string
  onSubmit: (details: FlagDetails) => Promise<void>
}

/** Keeps no draft, because a flag must not reach the storage of the browser. */
export function FlagForm({ challenge, format, onSubmit }: Props) {
  const text = useText()
  const { state, findings } = challenge
  const entered = useRef("")
  useUnsavedInput(() => entered.current.trim() !== "")
  const reportLate = useLateReport(challenge, (text) => text.flagNotKept)
  const { submit, pending, fieldErrors, formFailure } = useFormSubmit<Values>(
    ({ text, based_on = [] }) =>
      reportLate(
        onSubmit({ text: text.trim(), based_on: based_on.map(Number) })
      ),
    {
      invalid_flag: "text",
      invalid_based_on: "based_on",
    }
  )
  return (
    <Form<Values>
      errors={fieldErrors}
      onFormSubmit={submit}
      className="flex flex-col gap-4"
    >
      <FormFields pending={pending}>
        <FormField
          name="text"
          label={text.flag}
          hint={text.flagHint}
          validate={(flag) => (String(flag).trim() ? null : text.flagMissing)}
        >
          <Input
            onChange={({ target }) => {
              entered.current = target.value
            }}
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            aria-required
            className="h-9 font-mono"
          />
          {format && <FlagFormatNote format={format} />}
        </FormField>
        {findings.length > 0 && (
          <BasedOnField findings={findings} hint={text.flagBasedOnHint} />
        )}
      </FormFields>
      <FlagConsequence current={state} next={stateAfterSaving(state)} />
      {formFailure && <FailureMessage failure={formFailure} />}
      <DialogActions
        submitLabel={text.add}
        pendingLabel={text.adding}
        pending={pending}
      />
    </Form>
  )
}
