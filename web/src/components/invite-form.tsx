import { Form } from "@base-ui/react/form"

import { type InviteDetails, maxInviteUses } from "@/api"
import { DialogActions } from "@/components/dialog-actions"
import { FailureMessage } from "@/components/failure-message"
import { FormField } from "@/components/form-field"
import { InviteLifetimeField } from "@/components/invite-lifetime-field"
import { Input } from "@/components/ui/input"
import { useFieldErrors } from "@/hooks/use-field-errors"
import { useSubmit } from "@/hooks/use-submit"
import { useText } from "@/i18n/language"
import { serverNow } from "@/server-clock"

const dayMs = 24 * 60 * 60 * 1000

type Values = { name: string; days: number; uses: string }
type Props = { onSubmit: (details: InviteDetails) => Promise<void> }

export function InviteForm({ onSubmit }: Props) {
  const text = useText()
  const { submit, failure, pending } = useSubmit<Values>(
    ({ name, days, uses }) =>
      onSubmit({
        name,
        expires_at: new Date(serverNow() + days * dayMs).toISOString(),
        uses: Number(uses),
      })
  )
  const fieldErrors = useFieldErrors(failure, { invalid_title: "name" })

  function validateUses(entered: unknown) {
    const uses = Number(entered)
    const valid = Number.isInteger(uses) && uses >= 1 && uses <= maxInviteUses
    return valid ? null : text.inviteUsesInvalid
  }

  return (
    <Form<Values>
      errors={fieldErrors}
      onFormSubmit={submit}
      className="flex flex-col gap-4"
    >
      <FormField name="name" label={text.inviteName} hint={text.inviteNameHint}>
        <Input autoComplete="off" className="h-9" />
      </FormField>
      <InviteLifetimeField name="days" />
      <FormField name="uses" label={text.inviteUses} validate={validateUses}>
        <Input
          defaultValue="1"
          inputMode="numeric"
          autoComplete="off"
          aria-required
          className="h-9 tabular-nums"
        />
      </FormField>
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
