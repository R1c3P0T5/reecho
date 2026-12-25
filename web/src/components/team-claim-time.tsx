import { Field } from "@base-ui/react/field"
import { Form } from "@base-ui/react/form"
import { useState } from "react"

import { getTeam, type Team, updateTeam } from "@/api"
import { FailureMessage } from "@/components/failure-message"
import { FormField } from "@/components/form-field"
import { PendingButton } from "@/components/pending-button"
import { SettingsSection } from "@/components/settings-section"
import { Input } from "@/components/ui/input"
import { WhenLoaded } from "@/components/when-loaded"
import { useFormSubmit } from "@/hooks/use-form-submit"
import { useLeaveCheck } from "@/hooks/use-leave-check"
import { useLoaded } from "@/hooks/use-loaded"
import { useTeamEvents } from "@/hooks/use-team-events"
import { useText } from "@/i18n/language"

const shortest = 15
const longest = 24 * 60
const teamEvents = ["team_changed"] as const

/** How long work on a challenge of the team lasts without an update. */
export function TeamClaimTime({ teamId }: { teamId: string }) {
  const text = useText()
  const { loaded, refresh, retry } = useLoaded(getTeam, teamId)
  useTeamEvents(teamId, teamEvents, refresh)

  return (
    <SettingsSection title={text.claimTime}>
      <WhenLoaded loaded={loaded} onRetry={retry}>
        {(team) => <ClaimTimeForm team={team} onSaved={refresh} />}
      </WhenLoaded>
    </SettingsSection>
  )
}

type Props = { team: Team; onSaved: () => Promise<unknown> }

type Values = { claim_minutes: string }

function ClaimTimeForm({ team, onSaved }: Props) {
  const text = useText()
  const saved = String(team.claim_minutes)
  /** Undefined while the field shows the saved value. */
  const [entered, setEntered] = useState<string>()
  const isChanged = entered !== undefined && entered.trim() !== saved
  useLeaveCheck({
    subject: "input",
    isHeld: (staysOnPath) => !staysOnPath && isChanged,
    holdsTab: true,
  })
  const { submit, pending, fieldErrors, formFailure } = useFormSubmit<Values>(
    async ({ claim_minutes }) => {
      await updateTeam(team.id, { claim_minutes: Number(claim_minutes) })
      await onSaved()
      setEntered(undefined)
    },
    { invalid_team_claim_minutes: "claim_minutes" }
  )

  function validate(value: unknown) {
    // Number() alone takes 1e2 and 0x20.
    const minutes = /^\s*\d+\s*$/.test(String(value)) ? Number(value) : 0
    return minutes >= shortest && minutes <= longest
      ? null
      : text.errors.invalid_team_claim_minutes
  }

  return (
    <Form<Values>
      errors={fieldErrors}
      onFormSubmit={submit}
      className="flex flex-col items-start gap-3"
    >
      <FormField
        name="claim_minutes"
        label={text.claimTimeMinutes}
        hint={text.claimTimeEffect}
        validate={validate}
      >
        <Field.Control
          value={entered ?? saved}
          onValueChange={setEntered}
          inputMode="numeric"
          autoComplete="off"
          render={<Input className="w-28 tabular-nums" />}
        />
      </FormField>
      {formFailure && <FailureMessage failure={formFailure} />}
      {isChanged && (
        <PendingButton
          type="submit"
          label={text.save}
          pendingLabel={text.saving}
          pending={pending}
        />
      )}
    </Form>
  )
}
