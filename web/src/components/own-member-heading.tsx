import { PencilIcon } from "lucide-react"
import { useId, useState } from "react"

import type { Member, Membership, User } from "@/api"
import { InPlaceForm } from "@/components/in-place-form"
import { MemberHeading } from "@/components/member-heading"
import { OwnProfile } from "@/components/own-profile"
import { RenameUser } from "@/components/rename-user"
import { Button } from "@/components/ui/button"
import { useText } from "@/i18n/language"

type Props = {
  team: Membership
  member: Member
  /** Resolves once the page shows the saved account. */
  onSaved: (user: User) => Promise<void>
}

/** The heading of the page of the user, where they change their name and profile. */
export function OwnMemberHeading({ team, member, onSaved }: Props) {
  const text = useText()
  const [isRenaming, setIsRenaming] = useState(false)
  const renameId = useId()
  const close = () => setIsRenaming(false)

  return (
    <MemberHeading
      team={team}
      member={member}
      nameAction={
        !isRenaming && (
          <Button
            id={renameId}
            variant="ghost"
            size="icon-sm"
            className="text-muted-foreground"
            aria-label={text.changeName}
            onClick={() => setIsRenaming(true)}
          >
            <PencilIcon />
          </Button>
        )
      }
    >
      {isRenaming && (
        <InPlaceForm
          label={text.changeName}
          onClose={close}
          elementToFocus={() => document.getElementById(renameId)}
          className="max-w-message"
        >
          <RenameUser
            currentName={member.name}
            onRenamed={onSaved}
            onDone={close}
          />
        </InPlaceForm>
      )}
      <OwnProfile profile={member} onSaved={onSaved} />
    </MemberHeading>
  )
}
