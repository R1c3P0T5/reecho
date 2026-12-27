import { PencilIcon } from "lucide-react"
import { useId, useState } from "react"

import type { Member, Membership, User } from "@/api"
import { EditProfile } from "@/components/edit-profile"
import { MemberHeading } from "@/components/member-heading"
import { hasProfile, ProfileDetails } from "@/components/profile-details"
import { Button } from "@/components/ui/button"
import { useText } from "@/i18n/language"

type Props = {
  team: Membership
  member: Member
  /** Resolves once the page shows the saved account. */
  onSaved: (user: User) => Promise<void>
}

/** The heading of the page of the user, where they change their profile. */
export function OwnMemberHeading({ team, member, onSaved }: Props) {
  const text = useText()
  const [isEditing, setIsEditing] = useState(false)
  const editId = useId()

  return (
    <MemberHeading
      team={team}
      member={member}
      nameAction={
        !isEditing && (
          <Button
            id={editId}
            variant="ghost"
            size="icon-sm"
            className="text-muted-foreground max-md:size-10"
            aria-label={text.profile.edit}
            onClick={() => setIsEditing(true)}
          >
            <PencilIcon />
          </Button>
        )
      }
    >
      {isEditing ? (
        <EditProfile
          user={member}
          onSaved={onSaved}
          onClose={() => setIsEditing(false)}
          openerId={editId}
        />
      ) : (
        hasProfile(member) && <ProfileDetails profile={member} />
      )}
    </MemberHeading>
  )
}
