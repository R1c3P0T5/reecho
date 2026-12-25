import { useState } from "react"

import { type ChallengeDetails, type FullChallenge, getChallenge } from "@/api"
import { ChallengeForm } from "@/components/challenge-form"
import { ChangedText } from "@/components/changed-text"
import { EditConflict } from "@/components/edit-conflict"
import { UntrustedText } from "@/components/untrusted-text"
import { ValueChange } from "@/components/value-change"
import {
  type ChallengeField,
  type Conflict,
  challengeFields,
  namesOf,
} from "@/edits"
import {
  chosenFiles,
  useAddOrganizerFiles,
} from "@/hooks/use-add-organizer-files"
import { useEdit } from "@/hooks/use-edit"
import { enteredFields } from "@/hooks/use-late-failure"
import { useText } from "@/i18n/language"
import type { PickedFile } from "@/uploads"

type Props = {
  challenge: FullChallenge
  /** The categories of the other challenges. */
  categories: string[]
  onSave: (version: number, changes: Partial<ChallengeDetails>) => Promise<void>
  onDone: () => void
}

/** Starts anew each time the edit begins. */
export function EditChallenge({
  challenge,
  categories,
  onSave,
  onDone,
}: Props) {
  const text = useText()
  const addFiles = useAddOrganizerFiles()
  const [files, setFiles] = useState<PickedFile[]>([])
  const { base, details, conflict, save } = useEdit<
    ChallengeDetails,
    FullChallenge
  >({
    pageItem: challenge,
    subject: `${challenge.id} edit`,
    title: (text) => text.editChallenge,
    describe: (changes, text) => [
      ...enteredFields(
        namesOf(challengeFields).map((name) => [text[name], changes[name]])
      ),
      ...chosenFiles(files, text),
    ],
    item: challenge,
    fields: challengeFields,
    load: () => getChallenge(challenge.id),
    onSave,
  })
  return (
    <>
      <h1 className="sr-only">
        <UntrustedText>{challenge.name}</UntrustedText>
      </h1>
      {conflict && (
        <EditConflict
          key={base.version}
          title={text.editConflict.challenge}
          conflict={conflict}
          labels={text}
          showChange={(field) => (
            <FieldChange field={field} conflict={conflict} />
          )}
        />
      )}
      <ChallengeForm
        // The fields read their first value only.
        key={`form ${base.version}`}
        savedDetails={base}
        details={details}
        categories={categories}
        submitLabel={text.save}
        pendingLabel={text.saving}
        attachments={challenge.attachments.filter(
          ({ source }) => source === "challenge"
        )}
        files={files}
        onFilesChange={setFiles}
        onSubmit={async (entered) => {
          if (!(await save(entered))) return
          addFiles(challenge, files)
          onDone()
        }}
      />
    </>
  )
}

type FieldChangeProps = {
  field: ChallengeField
  conflict: Conflict<ChallengeDetails>
}

function FieldChange({ field, conflict }: FieldChangeProps) {
  const { before, after } = conflict
  return field === "description" ? (
    <ChangedText before={before.description} after={after.description} />
  ) : (
    <ValueChange from={before[field]} to={after[field]} />
  )
}
