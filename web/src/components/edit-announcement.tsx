import {
  type Announcement,
  type AnnouncementDetails,
  getAnnouncements,
  RequestError,
} from "@/api"
import { AnnouncementForm } from "@/components/announcement-form"
import { ChangedText } from "@/components/changed-text"
import { EditConflict } from "@/components/edit-conflict"
import { ValueChange } from "@/components/value-change"
import { announcementFields, type Conflict } from "@/edits"
import { useAddAnnouncement } from "@/hooks/use-add-announcement"
import { useBoardChallenges } from "@/hooks/use-board-challenges"
import { useCompetition } from "@/hooks/use-competition"
import { useEdit } from "@/hooks/use-edit"
import { enteredFields } from "@/hooks/use-late-failure"
import { formatList } from "@/i18n/format-list"
import { useLanguage, useText } from "@/i18n/language"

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
    load,
    onSave,
  })

  async function load() {
    const { announcements } = await getAnnouncements(competition.id)
    const current = announcements.find((each) => each.id === id)
    if (!current) throw new RequestError(404, "not_found")
    return current
  }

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
  const { language } = useLanguage()
  const challenges = useBoardChallenges()
  const { before, after } = conflict
  const namesOf = (ids: string[]) =>
    formatList(
      challenges.filter(({ id }) => ids.includes(id)).map(({ name }) => name),
      language
    )
  switch (field) {
    case "title":
      return <ValueChange from={before.title} to={after.title} />
    case "text":
      return <ChangedText before={before.text} after={after.text} />
    case "challenges":
      return (
        <ValueChange
          from={namesOf(before.challenges)}
          to={namesOf(after.challenges)}
        />
      )
  }
}
