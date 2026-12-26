import { loadAnnouncement } from "@/announcements"
import type { Announcement, AnnouncementDetails } from "@/api"
import { AnnouncementForm } from "@/components/announcement-form"
import { ChangedText } from "@/components/changed-text"
import { EditConflict } from "@/components/edit-conflict"
import { LinkedChallengesChange } from "@/components/linked-challenges-change"
import { ValueChange } from "@/components/value-change"
import { announcementFields, type Conflict } from "@/edits"
import { useAddAnnouncement } from "@/hooks/use-add-announcement"
import { useCompetition } from "@/hooks/use-competition"
import { useEdit } from "@/hooks/use-edit"
import { enteredFields } from "@/hooks/use-late-failure"
import { useText } from "@/i18n/language"

type Props = {
  announcement: Announcement
  onSave: (
    version: number,
    changes: Partial<AnnouncementDetails>
  ) => Promise<void>
  onSaved: () => void
  /** Set once the announcement is deleted, when the input can only become a new one. */
  onAddAsNew?: (details: AnnouncementDetails) => Promise<void>
}

/** Starts anew each time the edit begins. */
export function EditAnnouncement({
  announcement,
  onSave,
  onSaved,
  onAddAsNew,
}: Props) {
  const text = useText()
  const { competition } = useCompetition()
  const addAsNew = useAddAnnouncement(competition, async (details) =>
    onAddAsNew?.(details)
  )
  const { id } = announcement
  const { base, details, conflict, save } = useEdit<
    AnnouncementDetails,
    Announcement
  >({
    pageItem: competition,
    subject: `announcement ${id} edit`,
    title: (text) => text.announcements.edit,
    describe: ({ title, text: entered }, text) =>
      enteredFields([
        [text.announcements.titleField, title],
        [text.announcements.text, entered],
      ]),
    item: announcement,
    fields: announcementFields,
    load: () => loadAnnouncement(announcement),
    onSave,
  })

  return (
    <>
      {onAddAsNew && <p role="alert">{text.announcements.deleted}</p>}
      {conflict && !onAddAsNew && (
        <EditConflict
          key={base.version}
          title={text.editConflict.announcement}
          conflict={conflict}
          labels={{
            title: text.announcements.titleField,
            text: text.announcements.text,
            challenges: text.announcements.challenges,
          }}
          showChange={(field) => (
            <FieldChange field={field} conflict={conflict} />
          )}
        />
      )}
      <AnnouncementForm
        // The fields read their first value only.
        key={`form ${base.version}`}
        initial={details}
        saved={base}
        submitLabel={onAddAsNew ? text.announcements.addAsNew : text.save}
        pendingLabel={onAddAsNew ? text.adding : text.saving}
        onSubmit={async (entered) => {
          if (onAddAsNew) await addAsNew(entered)
          else if (await save(entered)) onSaved()
        }}
      />
    </>
  )
}

type FieldChangeProps = {
  field: keyof AnnouncementDetails
  conflict: Conflict<AnnouncementDetails>
}

function FieldChange({ field, conflict }: FieldChangeProps) {
  const { before, after } = conflict
  switch (field) {
    case "title":
      return <ValueChange from={before.title} to={after.title} />
    case "text":
      return <ChangedText before={before.text} after={after.text} />
    case "challenges":
      return (
        <LinkedChallengesChange
          from={before.challenges}
          to={after.challenges}
        />
      )
  }
}
