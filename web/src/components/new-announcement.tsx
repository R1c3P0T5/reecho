import type { AnnouncementDetails, BoardCompetition } from "@/api"
import { AnnouncementForm } from "@/components/announcement-form"
import { useAddAnnouncement } from "@/hooks/use-add-announcement"
import { useDraft } from "@/hooks/use-draft"
import { useText } from "@/i18n/language"

const empty: AnnouncementDetails = { title: "", text: "", challenges: [] }

type Props = {
  competition: BoardCompetition
  onAdd: (details: AnnouncementDetails) => Promise<void>
}

/** Goes on with the draft each time the form opens. */
export function NewAnnouncement({ competition, onAdd }: Props) {
  const text = useText()
  const draft = useDraft<AnnouncementDetails>(
    `${competition.id} new announcement`
  )
  const send = useAddAnnouncement(competition, onAdd)

  async function add(details: AnnouncementDetails) {
    await send(details)
    draft.forget()
  }

  return (
    <AnnouncementForm
      initial={{ ...empty, ...draft.initial }}
      saved={empty}
      submitLabel={text.add}
      pendingLabel={text.adding}
      onChange={draft.keep}
      onDiscard={draft.forget}
      onSubmit={add}
    />
  )
}
