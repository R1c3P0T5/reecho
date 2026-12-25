import { Form } from "@base-ui/react/form"
import { useState } from "react"

import {
  type Challenge,
  linkToCTFd,
  type NameConflict,
  RequestError,
} from "@/api"
import { FailureMessage } from "@/components/failure-message"
import { FormActions } from "@/components/form-actions"
import { FormFields } from "@/components/form-fields"
import { RadioField } from "@/components/radio-field"
import { UntrustedText } from "@/components/untrusted-text"
import { useSubmit } from "@/hooks/use-submit"
import { useUnsavedInput } from "@/hooks/use-unsaved-input"
import { useText } from "@/i18n/language"
import { visibleText } from "@/visible-text"

type Props = {
  conflict: NameConflict
  challenges: Challenge[]
  onLinked: () => Promise<void>
}

export function LinkToCTFdForm({ conflict, challenges, onLinked }: Props) {
  const { ctfd: ctfdText, noLongerAvailable } = useText()
  const text = ctfdText.nameConflicts
  const ids = [...conflict.external_ids].sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true })
  )
  const [first] = useState(ids[0])
  const [chosen, setChosen] = useState(first)
  useUnsavedInput(() => chosen !== first)
  // A choice stays when it is no longer offered, so that it does not change by itself.
  const offered = ids.includes(chosen) ? ids : [...ids, chosen]
  const findSynced = (ctfdId: string) =>
    challenges.find(({ external_id }) => external_id === ctfdId)
  const challenge = challenges.find(({ id }) => id === conflict.challenge)
  const synced = findSynced(chosen)
  /** Unset when the board has not brought both challenges. */
  const becomesSolved =
    challenge &&
    synced?.solved_on_platform &&
    !challenge.solved_on_platform &&
    challenge.state !== "solved"
  const { submit, failure, pending } = useSubmit<{ ctfdId: string }>(
    async ({ ctfdId }) => {
      // The server could still accept one that the list no longer offers.
      if (!ids.includes(ctfdId)) {
        throw new RequestError(404, "platform_challenge_not_found")
      }
      await linkToCTFd(conflict.challenge, ctfdId)
      await onLinked()
    }
  )
  return (
    <Form<{ ctfdId: string }>
      onFormSubmit={submit}
      className="flex flex-col gap-4"
    >
      <div className="flex flex-col gap-2 text-pretty">
        <p className="wrap-anywhere font-medium">
          <UntrustedText>{conflict.name}</UntrustedText>
        </p>
        <p className="text-muted-foreground">
          {text.consequence(becomesSolved)}
        </p>
      </div>
      <FormFields pending={pending}>
        <RadioField
          name="ctfdId"
          label={text.onCTFd}
          options={offered.map((ctfdId) => {
            const option = findSynced(ctfdId)
            const description = option ? ` ${text.describe(option)}` : ""
            const label = visibleText(`#${ctfdId}${description}`)
            return {
              value: ctfdId,
              label: ids.includes(ctfdId) ? label : noLongerAvailable(label),
            }
          })}
          defaultValue={chosen}
          onChange={setChosen}
        />
      </FormFields>
      {failure && !pending && <FailureMessage failure={failure} />}
      <FormActions
        submitLabel={text.link}
        pendingLabel={text.linking}
        pending={pending}
      />
    </Form>
  )
}
