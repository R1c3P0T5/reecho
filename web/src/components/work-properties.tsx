import type { FullChallenge } from "@/api"
import { acceptsWork } from "@/claims"
import { Assignees } from "@/components/assignees"
import { ChallengeFieldset } from "@/components/challenge-fieldset"
import { CurrentWork } from "@/components/current-work"
import { LinkedNote } from "@/components/linked-note"
import { PropertyRow } from "@/components/property-row"
import { StateMenu } from "@/components/state-menu"
import { TimeSince } from "@/components/time-since"
import type { ChallengeControl } from "@/hooks/use-challenge"
import { useText } from "@/i18n/language"

type Props = { challenge: FullChallenge; control: ChallengeControl }

/** Where the work stands and who does it. */
export function WorkProperties({ challenge, control }: Props) {
  const text = useText()
  return (
    <ChallengeFieldset>
      <div className="flex min-w-0 flex-col gap-4">
        <dl className="flex flex-col gap-2">
          <PropertyRow name={text.stateProperty}>
            <StateMenu challenge={challenge} onMove={control.move} />
            <TimeSince time={challenge.state_since} phrase={text.forAge} />
          </PropertyRow>
          <PropertyRow name={text.assignees}>
            <Assignees
              assignees={challenge.assignees}
              onAssign={control.assign}
              onUnassign={control.unassign}
            />
          </PropertyRow>
        </dl>
        {challenge.state_note && (
          <p className="wrap-anywhere text-pretty rounded-md bg-card px-3 py-2">
            <LinkedNote>{challenge.state_note}</LinkedNote>
          </p>
        )}
        {acceptsWork(challenge) && <CurrentWork challenge={challenge} />}
      </div>
    </ChallengeFieldset>
  )
}
