import { Form } from "@base-ui/react/form"
import { useRef, useState } from "react"

import {
  type CTFdCredentialKind,
  type CTFdSource,
  type CTFdSourceInput,
  maxSyncMinutes,
} from "@/api"
import { FailureMessage } from "@/components/failure-message"
import { FormField } from "@/components/form-field"
import { FormFields } from "@/components/form-fields"
import { managerOptOuts, PasswordField } from "@/components/password-field"
import { PendingButton } from "@/components/pending-button"
import { RadioField } from "@/components/radio-field"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useFieldErrors } from "@/hooks/use-field-errors"
import { useSubmit } from "@/hooks/use-submit"
import { useText } from "@/i18n/language"
import { webAddress } from "@/web-address"

const defaultSyncMinutes = 5

type Values = {
  url: string
  credential_kind: CTFdCredentialKind
  credential: string
  minutes: string
}

type Props = {
  /** The connection to replace, or null. */
  source: CTFdSource | null
  onSubmit: (input: CTFdSourceInput) => Promise<void>
  onCancel: () => void
}

export function CTFdForm({ source, onSubmit, onCancel }: Props) {
  const text = useText()
  const { form, credentials } = text.ctfd
  const [kind, setKind] = useState(source?.credential_kind ?? "token")
  /** Each one remounts the credential field, which forgets what was sent. */
  const [sends, setSends] = useState(0)
  const { submit, failure, pending } = useSubmit<Values>(
    ({ url, credential_kind, credential, minutes }) =>
      onSubmit({
        url: url.trim(),
        credential_kind,
        credential: credential.trim(),
        interval_minutes: Number(minutes),
      })
  )

  const saveButton = useRef<HTMLButtonElement>(null)

  function submitFromButton(values: Values) {
    // The fields are about to become inert.
    saveButton.current?.focus()
    setSends((count) => count + 1)
    return submit(values)
  }

  // An error under a field blocks the form until that field changes, so what CTFd answers is not one.
  const fieldErrors = useFieldErrors(failure, {
    invalid_platform_url: "url",
    invalid_platform_credential: "credential",
    invalid_sync_interval: "minutes",
  })

  const require = (missing: string) => (entered: unknown) =>
    String(entered ?? "").trim() ? null : missing

  function validateAddress(entered: unknown) {
    const address = String(entered ?? "").trim()
    if (!address) return form.addressMissing
    // Refused here, a typing error does not cost the credential.
    const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(address)
      ? address
      : `https://${address}`
    return webAddress(withScheme) ? null : text.errors.invalid_platform_url
  }

  function validateMinutes(entered: unknown) {
    const minutes = Number(entered)
    const valid =
      Number.isInteger(minutes) && minutes >= 1 && minutes <= maxSyncMinutes
    return valid ? null : text.errors.invalid_sync_interval
  }

  return (
    <Form<Values>
      errors={fieldErrors}
      onFormSubmit={submitFromButton}
      className="flex flex-col gap-6"
    >
      <FormFields pending={pending}>
        <FormField
          name="url"
          label={text.ctfd.address}
          hint={source ? form.changedAddress : form.addressHint}
          validate={validateAddress}
        >
          <Input
            defaultValue={source?.url}
            {...managerOptOuts}
            type="text"
            placeholder="https://ctf.example.com"
            inputMode="url"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            aria-required
            className="h-9"
          />
        </FormField>
        <RadioField<CTFdCredentialKind>
          name="credential_kind"
          label={text.ctfd.credentialKind}
          options={[
            { value: "token", label: credentials.token },
            { value: "session", label: credentials.session },
          ]}
          defaultValue={kind}
          onChange={setKind}
        />
        <PasswordField
          key={`${kind}-${sends}`}
          name="credential"
          label={credentials[kind]}
          hint={form.whereToFind[kind]}
          // Keeps the browser from filling in the Reecho password.
          autoComplete="new-password"
          ignoredByManagers
          validate={require(form.credentialMissing)}
        />
        <FormField
          name="minutes"
          label={text.ctfd.interval}
          hint={form.minutesHint}
          validate={validateMinutes}
        >
          <Input
            defaultValue={source?.interval_minutes ?? defaultSyncMinutes}
            inputMode="numeric"
            autoComplete="off"
            aria-required
            className="h-9 w-24 tabular-nums"
          />
        </FormField>
      </FormFields>
      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">{form.effects.title}</h2>
        <ul className="flex list-disc flex-col gap-1 pl-5 text-pretty">
          <li>{form.effects.reads}</li>
          <li>{form.effects.account}</li>
          <li>{form.effects.secret}</li>
        </ul>
      </section>
      {failure && !pending && (
        <div className="flex flex-col gap-1">
          {!fieldErrors && <FailureMessage failure={failure} />}
          <p className="text-muted-foreground">{form.credentialCleared}</p>
        </div>
      )}
      <div className="flex justify-end gap-2">
        <Button
          variant="outline"
          size="lg"
          className="border-input max-md:min-h-10"
          // The server finishes the check in any case.
          disabled={pending}
          onClick={onCancel}
        >
          {text.cancel}
        </Button>
        <PendingButton
          type="submit"
          ref={saveButton}
          label={form.submit}
          pendingLabel={form.submitting}
          pending={pending}
        />
      </div>
    </Form>
  )
}
