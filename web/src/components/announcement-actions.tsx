import { PencilIcon, Trash2Icon } from "lucide-react"

import { headlineOf } from "@/announcements"
import type { Announcement } from "@/api"
import { ActionsMenu } from "@/components/actions-menu"
import { Button } from "@/components/ui/button"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { useText } from "@/i18n/language"

type Props = {
  announcement: Announcement
  onEditStart: () => void
  onDeleteStart: () => void
}

/** What a member can do with an announcement. One from CTFd keeps its text. */
export function AnnouncementActions({
  announcement,
  onEditStart,
  onDeleteStart,
}: Props) {
  const text = useText()
  if (announcement.managed_by === "platform") {
    return (
      <Button
        variant="ghost"
        size="xs"
        className="-mr-2 text-muted-foreground focus-visible:text-foreground"
        onClick={onEditStart}
      >
        {text.announcements.editChallenges}
      </Button>
    )
  }
  return (
    <ActionsMenu
      itemName={headlineOf(announcement)}
      className="text-muted-foreground focus-visible:text-foreground aria-expanded:text-foreground"
    >
      <DropdownMenuItem onClick={onEditStart}>
        <PencilIcon />
        {text.edit}
      </DropdownMenuItem>
      <DropdownMenuItem variant="destructive" onClick={onDeleteStart}>
        <Trash2Icon />
        {text.delete}
      </DropdownMenuItem>
    </ActionsMenu>
  )
}
