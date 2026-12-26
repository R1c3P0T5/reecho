import { Form } from "@base-ui/react/form"
import { useState } from "react"

import { loadAnnouncement } from "@/announcements"
import type { Announcement, AnnouncementDetails } from "@/api"
import { EditConflict } from "@/components/edit-conflict"
import { FailureMessage } from "@/components/failure-message"
import { FormActions } from "@/components/form-actions"
import { FormFields } from "@/components/form-fields"
import { LinkedChallengesChange } from "@/components/linked-challenges-change"
import { LinkedChallengesField } from "@/components/linked-challenges-field"
import { announcementFields, hasChanges } from "@/edits"
import { useBoardChallenges } from "@/hooks/use-board-challenges"
import { useCompetition } from "@/hooks/use-competition"
import { useEdit } from "@/hooks/use-edit"
import { useFormSubmit } from "@/hooks/use-form-submit"
import { useUnsavedInput } from "@/hooks/use-unsaved-input"
import { useText } from "@/i18n/language"

type Links = Pick<AnnouncementDetails, "challenges">

const fields = { challenges: announcementFields.challenges }

type Props = {
  announcement: Announcement
  onSave: (version: number, changes: Partial<Links>) => Promise<void>
  onSaved: () => void
}

/** Corrects which challenges an announcement from CTFd is about. */
export function EditAnnouncementChallenges({
  announcement,
  onSave,
  onSaved,
}: Props) {
  const text = useText()
  const { competition } = useCompetition()
  const { base, details, conflict, save } = useEdit<Links, Announcement>({
    pageItem: competition,
    subject: `announcement ${announcement.id} challenges`,
    title: (text) => text.announcements.editChallenges,
    item: announcement,
    fields,
    load: () => loadAnnouncement(announcement),
    onSave,
  })
  return (
    <>
      {conflict && (
        <EditConflict
          key={base.version}
          title={text.editConflict.announcement}
          conflict={conflict}
          labels={{ challenges: text.announcements.challenges }}
          showChange={() => (
            <LinkedChallengesChange
              from={conflict.before.challenges}
              to={conflict.after.challenges}
            />
          )}
        />
      )}
      <AnnouncementChallengesForm
        // The field reads its first value only.
        key={`form ${base.version}`}
        initial={details.challenges}
        saved={base}
        onSubmit={async (links) => {
          if (await save(links)) onSaved()
        }}
      />
    </>
  )
}

type FormProps = {
  /** What the field starts with. */
  initial: string[]
  /** What the server has. */
  saved: Links
  onSubmit: (links: Links) => Promise<void>
}

function AnnouncementChallengesForm({ initial, saved, onSubmit }: FormProps) {
  const text = useText()
  const boardChallenges = useBoardChallenges()
  const [challenges, setChallenges] = useState(initial)
  const { submit, pending, fieldErrors, formFailure } = useFormSubmit<unknown>(
    () => onSubmit({ challenges }),
    { challenge_not_found: "challenges" }
  )
  useUnsavedInput(() => hasChanges(fields, saved, { challenges }))
  return (
    <Form
      errors={fieldErrors}
      onFormSubmit={submit}
      className="flex flex-col gap-4"
    >
      <FormFields pending={pending}>
        <LinkedChallengesField
          hint={text.announcements.syncedChallengesHint}
          challenges={boardChallenges}
          value={challenges}
          onChange={setChallenges}
        />
      </FormFields>
      {formFailure && <FailureMessage failure={formFailure} />}
      <FormActions
        submitLabel={text.save}
        pendingLabel={text.saving}
        pending={pending}
      />
    </Form>
  )
}
