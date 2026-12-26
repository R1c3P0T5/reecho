import { useState } from "react"

import type { Announcement, AnnouncementDetails } from "@/api"
import { AnnouncementActions } from "@/components/announcement-actions"
import { AnnouncementByline } from "@/components/announcement-byline"
import { AnnouncementText } from "@/components/announcement-text"
import { ChallengeLink } from "@/components/challenge-link"
import { DeleteAnnouncement } from "@/components/delete-announcement"
import { EditAnnouncement } from "@/components/edit-announcement"
import { EditAnnouncementChallenges } from "@/components/edit-announcement-challenges"
import { InPlaceForm } from "@/components/in-place-form"
import { UntrustedText } from "@/components/untrusted-text"
import { useBoardChallenges } from "@/hooks/use-board-challenges"
import { itemId } from "@/hooks/use-item-to-focus"
import { useText } from "@/i18n/language"

type Props = {
  announcement: Announcement
  isEditing: boolean
  /** Someone deleted it while its form was open. */
  isDeleted: boolean
  onEditStart: () => void
  onEditEnd: () => void
  onAddAsNew: (details: AnnouncementDetails) => Promise<void>
  /** Where the focus goes after the form, if what opened it is gone. */
  elementToFocus: () => HTMLElement | null
  onEdit: (
    version: number,
    changes: Partial<AnnouncementDetails>
  ) => Promise<void>
  onDelete: () => Promise<void>
}

export function AnnouncementItem({
  announcement,
  isEditing,
  isDeleted,
  onEditStart,
  onEditEnd,
  onAddAsNew,
  elementToFocus,
  onEdit,
  onDelete,
}: Props) {
  const text = useText()
  const challenges = useBoardChallenges()
  const [isDeleting, setIsDeleting] = useState(false)
  const { id, title, managed_by } = announcement
  const isManaged = managed_by === "platform"
  const linked = challenges.filter((each) =>
    announcement.challenges.includes(each.id)
  )
  const elementId = itemId("announcement", id)
  return (
    <li
      id={elementId}
      tabIndex={-1}
      className="flex scroll-mt-4 flex-col gap-2 py-4 outline-none focus-visible:ring-2 focus-visible:ring-ring max-md:scroll-mt-16"
    >
      {isEditing ? (
        <InPlaceForm
          label={
            isManaged
              ? text.announcements.editChallenges
              : text.announcements.edit
          }
          onClose={onEditEnd}
          elementToFocus={elementToFocus}
        >
          {isManaged ? (
            <EditAnnouncementChallenges
              announcement={announcement}
              onSave={onEdit}
              onSaved={onEditEnd}
            />
          ) : (
            <EditAnnouncement
              announcement={announcement}
              onSave={onEdit}
              onSaved={onEditEnd}
              onAddAsNew={isDeleted ? onAddAsNew : undefined}
            />
          )}
        </InPlaceForm>
      ) : (
        <>
          <div className="flex items-start justify-between gap-4">
            <div className="flex min-w-0 flex-col gap-1">
              {title && (
                <h2 className="wrap-anywhere font-semibold">
                  <UntrustedText>{title}</UntrustedText>
                </h2>
              )}
              <AnnouncementByline announcement={announcement} />
            </div>
            {/* As high as one line, so that the button adds no space above the text. */}
            <div className="flex h-5 shrink-0 items-center">
              <AnnouncementActions
                announcement={announcement}
                onEditStart={onEditStart}
                onDeleteStart={() => setIsDeleting(true)}
              />
            </div>
          </div>
          <AnnouncementText announcement={announcement} headingsBelow={2} />
          {linked.length > 0 && (
            <dl className="flex flex-wrap gap-x-3 gap-y-1 supporting-text">
              <dt className="text-muted-foreground">
                {text.announcements.challenges}
              </dt>
              {linked.map((challenge) => (
                <dd key={challenge.id} className="min-w-0">
                  <ChallengeLink challenge={challenge} />
                </dd>
              ))}
            </dl>
          )}
        </>
      )}
      <DeleteAnnouncement
        announcement={announcement}
        open={isDeleting}
        onClose={() => setIsDeleting(false)}
        onDelete={onDelete}
      />
    </li>
  )
}
