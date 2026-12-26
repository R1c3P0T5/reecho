import { PlusIcon } from "lucide-react"
import { useId, useState } from "react"
import { useLocation } from "react-router"

import type { AnnouncementDetails } from "@/api"
import { AnnouncementItem } from "@/components/announcement-item"
import { InPlaceForm } from "@/components/in-place-form"
import { NewAnnouncement } from "@/components/new-announcement"
import { PageContent } from "@/components/page-content"
import { PageHeading } from "@/components/page-heading"
import { RefreshFailure } from "@/components/refresh-failure"
import { Button } from "@/components/ui/button"
import { WhenLoaded } from "@/components/when-loaded"
import { useAnnouncements } from "@/hooks/use-announcements"
import { useCompetition } from "@/hooks/use-competition"
import { useEditedAnnouncements } from "@/hooks/use-edited-announcements"
import {
  announcementsHeadingId,
  itemId,
  useItemToFocus,
} from "@/hooks/use-item-to-focus"
import { useLinkedElement } from "@/hooks/use-linked-element"
import { useText } from "@/i18n/language"

/** What the organizers announced, the newest first. */
export function Announcements() {
  const text = useText().announcements
  const { competition, board } = useCompetition()
  const { loaded, refreshFailure, refresh, retry, add, edit, remove } =
    useAnnouncements(competition.id, competition.team)
  const [isAdding, setIsAdding] = useState(false)
  const addButtonId = useId()
  const { setItemToFocus, takeItemToFocus } = useItemToFocus()
  const { withEdited, startEdit, endEdit } = useEditedAnnouncements(
    competition.id
  )
  const rows =
    loaded.state === "loaded" ? withEdited(loaded.value.announcements) : []
  const { hash } = useLocation()
  useLinkedElement(
    loaded.state === "loaded" && hash ? hash.slice(1) : undefined
  )
  const failure = refreshFailure ?? board.refreshFailure
  // A link, such as that of a notification, can name one that is gone.
  const isLinkedOneDeleted =
    loaded.state === "loaded" &&
    hash.startsWith(`#${itemId("announcement", "")}`) &&
    !rows.some(
      ({ announcement }) =>
        hash === `#${itemId("announcement", announcement.id)}`
    )

  async function addOne(details: AnnouncementDetails) {
    const { id } = await add(details)
    setItemToFocus(itemId("announcement", id))
    setIsAdding(false)
  }

  async function addAsNew(deletedId: string, details: AnnouncementDetails) {
    const { id } = await add(details)
    setItemToFocus(itemId("announcement", id))
    endEdit(deletedId)
  }

  function elementAfterEdit(id: string) {
    return (
      takeItemToFocus() ??
      document.getElementById(itemId("announcement", id)) ??
      document.getElementById(announcementsHeadingId)
    )
  }

  async function refreshAll() {
    await Promise.all([refresh(), board.refresh()])
  }

  return (
    <PageContent>
      <div className="page-main gap-4">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-4">
          <div id={announcementsHeadingId} tabIndex={-1}>
            <PageHeading>{text.title}</PageHeading>
          </div>
          {loaded.state === "loaded" && !isAdding && (
            <Button
              id={addButtonId}
              // The row stays as high as the heading.
              className="-my-0.5 max-md:-my-1.5"
              onClick={() => setIsAdding(true)}
            >
              <PlusIcon data-icon="inline-start" />
              {text.add}
            </Button>
          )}
        </div>
        {loaded.state === "loaded" && failure && (
          <RefreshFailure failure={failure} onRetry={refreshAll} />
        )}
        {isLinkedOneDeleted && <p role="status">{text.deleted}</p>}
        {isAdding && (
          <InPlaceForm
            label={text.add}
            onClose={() => setIsAdding(false)}
            elementToFocus={() =>
              takeItemToFocus() ?? document.getElementById(addButtonId)
            }
          >
            <NewAnnouncement competition={competition} onAdd={addOne} />
          </InPlaceForm>
        )}
        <WhenLoaded loaded={loaded} onRetry={retry}>
          {() =>
            rows.length > 0 ? (
              <ul aria-label={text.title} className="divide-y border-y">
                {rows.map(({ announcement, isEditing, isDeleted }) => (
                  <AnnouncementItem
                    key={announcement.id}
                    announcement={announcement}
                    isEditing={isEditing}
                    isDeleted={isDeleted}
                    onEditStart={() => startEdit(announcement)}
                    onEditEnd={() => endEdit(announcement.id)}
                    onAddAsNew={(details) => addAsNew(announcement.id, details)}
                    elementToFocus={() => elementAfterEdit(announcement.id)}
                    onEdit={(...changes) => edit(announcement.id, ...changes)}
                    onDelete={() => remove(announcement.id)}
                  />
                ))}
              </ul>
            ) : (
              !isAdding && <p className="text-muted-foreground">{text.none}</p>
            )
          }
        </WhenLoaded>
      </div>
    </PageContent>
  )
}
