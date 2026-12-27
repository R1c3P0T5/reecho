import { PencilIcon } from "lucide-react"
import { useId, useState } from "react"

import type { User } from "@/api"
import { EditProfile } from "@/components/edit-profile"
import { MemberAvatar } from "@/components/member-avatar"
import { ProfileDetails } from "@/components/profile-details"
import { Button } from "@/components/ui/button"
import { useText } from "@/i18n/language"

type Props = { user: User; onSaved: (user: User) => void }

/** The profile of the user, and the form that changes it in its place. */
export function OwnProfile({ user, onSaved }: Props) {
  const text = useText()
  const [isEditing, setIsEditing] = useState(false)
  const editId = useId()

  if (isEditing) {
    return (
      <EditProfile
        user={user}
        onSaved={onSaved}
        onClose={() => setIsEditing(false)}
        openerId={editId}
      />
    )
  }
  return (
    <div className="flex min-w-0 flex-col items-start gap-3">
      <div className="flex min-w-0 max-w-full gap-3">
        <MemberAvatar
          userId={user.id}
          name={user.name}
          className="size-16 text-2xl"
        />
        <div className="flex min-w-0 flex-col items-start justify-center gap-2">
          <ProfileDetails profile={user} />
        </div>
      </div>
      <Button
        id={editId}
        variant="secondary"
        size="sm"
        className="max-md:h-10"
        onClick={() => setIsEditing(true)}
      >
        <PencilIcon data-icon="inline-start" />
        {text.profile.edit}
      </Button>
    </div>
  )
}
