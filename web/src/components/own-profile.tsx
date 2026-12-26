import { PencilIcon, PlusIcon } from "lucide-react"
import { useId, useState } from "react"

import { changeProfile, type Profile, type User } from "@/api"
import { InPlaceForm } from "@/components/in-place-form"
import { hasProfile, ProfileDetails } from "@/components/profile-details"
import { ProfileForm } from "@/components/profile-form"
import { Button } from "@/components/ui/button"
import { useText } from "@/i18n/language"

type Props = {
  profile: Profile
  /** Resolves once the page shows the saved profile. */
  onSaved: (user: User) => void | Promise<void>
}

/** The profile of the user, and the form that changes it in its place. */
export function OwnProfile({ profile, onSaved }: Props) {
  const text = useText()
  const [isEditing, setIsEditing] = useState(false)
  const editId = useId()
  const close = () => setIsEditing(false)

  if (isEditing) {
    return (
      <InPlaceForm
        label={text.profile.edit}
        onClose={close}
        elementToFocus={() => document.getElementById(editId)}
        className="max-w-message"
      >
        <ProfileForm
          saved={profile}
          onSubmit={async (entered) => {
            await onSaved(await changeProfile(entered))
            close()
          }}
        />
      </InPlaceForm>
    )
  }
  const isEmpty = !hasProfile(profile)
  const Icon = isEmpty ? PlusIcon : PencilIcon
  return (
    <div className="flex min-w-0 flex-col items-start gap-2">
      <ProfileDetails profile={profile} />
      <Button
        id={editId}
        variant="secondary"
        size="sm"
        className="max-md:h-10"
        onClick={() => setIsEditing(true)}
      >
        <Icon data-icon="inline-start" />
        {isEmpty ? text.profile.add : text.profile.edit}
      </Button>
    </div>
  )
}
