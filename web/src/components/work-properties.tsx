import { useId } from "react"

import type { FullChallenge } from "@/api"
import { Assignees } from "@/components/assignees"
import { ChallengeFieldset } from "@/components/challenge-fieldset"
import { CurrentWork } from "@/components/current-work"
import { InPlaceForm } from "@/components/in-place-form"
import { LinkedNote } from "@/components/linked-note"
import { MoveFailure } from "@/components/move-failure"
import { PropertyRow } from "@/components/property-row"
import { SolvedWriteupLink } from "@/components/solved-writeup-link"
import { StateMenu } from "@/components/state-menu"
import { StateNoteForm } from "@/components/state-note-form"
import { TimeSince } from "@/components/time-since"
import type { ChallengeControl } from "@/hooks/use-challenge"
import { useMoves } from "@/hooks/use-moves"
import { useText } from "@/i18n/language"

type Props = { challenge: FullChallenge; control: ChallengeControl }

/** Where the work stands and who does it. */
export function WorkProperties({ challenge, control }: Props) {
  const text = useText()
  const menuId = useId()
  const { requestMove, ...moves } = useMoves([challenge], control.move)
  const { question, answer, closeQuestion, failed, dismissFailure } = moves
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <ChallengeFieldset>
        <dl className="flex flex-col gap-2">
          <PropertyRow name={text.stateProperty}>
            <StateMenu
              id={menuId}
              challenge={challenge}
              onRequestMove={(to) => requestMove(challenge, to)}
            />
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
      </ChallengeFieldset>
      {question?.open && (
        <InPlaceForm
          label={text.stateNote[question.to].title}
          onClose={closeQuestion}
          elementToFocus={() => document.getElementById(menuId)}
        >
          <StateNoteForm
            label={text.stateNote[question.to].label}
            missing={text.stateNote[question.to].missing}
            submitLabel={text.stateNote[question.to].action}
            onSubmit={async (note) => {
              await answer(note)
              closeQuestion()
            }}
          />
        </InPlaceForm>
      )}
      {challenge.state_note && !question?.open && (
        <p className="wrap-anywhere text-pretty rounded-md bg-card px-3 py-2">
          <LinkedNote>{challenge.state_note}</LinkedNote>
        </p>
      )}
      <ChallengeFieldset className="empty:hidden">
        <CurrentWork challenge={challenge} />
      </ChallengeFieldset>
      {challenge.state === "solved" && (
        <SolvedWriteupLink challenge={challenge} />
      )}
      {failed && <MoveFailure {...failed} onDismiss={dismissFailure} />}
    </div>
  )
}
