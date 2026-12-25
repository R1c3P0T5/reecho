import { Form } from "@base-ui/react/form"
import { useRef } from "react"

import { type InviteDetails, maxInviteUses } from "@/api"
import { DialogActions } from "@/components/dialog-actions"
import { FailureMessage } from "@/components/failure-message"
import { FormField } from "@/components/form-field"
import { RadioField } from "@/components/radio-field"
import { Input } from "@/components/ui/input"
import { useFormSubmit } from "@/hooks/use-form-submit"
import { useUnsavedInput } from "@/hooks/use-unsaved-input"
import { useText } from "@/i18n/language"
import { serverNow } from "@/server-clock"

const dayMs = 24 * 60 * 60 * 1000
const lifetimes = [1, 7, 14]
const defaultDays = 7
const defaultUses = "1"

type Values = { name: string; days: number; uses: string }
type Props = { onSubmit: (details: InviteDetails) => Promise<void> }

export function InviteForm({ onSubmit }: Props) {
  const text = useText()
  const form = useRef<HTMLFormElement>(null)
  useUnsavedInput(() => {
    if (!form.current) return false
    const values = new FormData(form.current)
    return (
      values.get("name") !== "" ||
      values.get("days") !== String(defaultDays) ||
      values.get("uses") !== defaultUses
    )
  })
  const { submit, pending, fieldErrors, formFailure } = useFormSubmit<Values>(
    ({ name, days, uses }) =>
      onSubmit({
        name,
        expires_at: new Date(serverNow() + days * dayMs).toISOString(),
        uses: Number(uses),
      }),
    { invalid_title: "name" }
  )

  function validateUses(entered: unknown) {
    const uses = Number(entered)
    const valid = Number.isInteger(uses) && uses >= 1 && uses <= maxInviteUses
    return valid ? null : text.inviteUsesInvalid
  }

  return (
    <Form<Values>
      ref={form}
      errors={fieldErrors}
      onFormSubmit={submit}
      className="flex flex-col gap-4"
    >
      <FormField name="name" label={text.inviteName} hint={text.inviteNameHint}>
        <Input autoComplete="off" className="h-9" />
      </FormField>
      <RadioField
        name="days"
        label={text.inviteLifetime}
        options={lifetimes.map((days) => ({
          value: days,
          label: text.days(days),
        }))}
        defaultValue={defaultDays}
      />
      <FormField name="uses" label={text.inviteUses} validate={validateUses}>
        <Input
          defaultValue={defaultUses}
          inputMode="numeric"
          autoComplete="off"
          aria-required
          className="h-9 tabular-nums"
        />
      </FormField>
      {formFailure && <FailureMessage failure={formFailure} />}
      <DialogActions
        submitLabel={text.create}
        pendingLabel={text.creating}
        pending={pending}
      />
    </Form>
  )
}
