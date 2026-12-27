import {
  changeProfile,
  getMe,
  removePicture,
  setPicture,
  type User,
} from "@/api"
import { InPlaceForm } from "@/components/in-place-form"
import { ProfileForm } from "@/components/profile-form"
import { useText } from "@/i18n/language"

type Props = {
  user: Parameters<typeof ProfileForm>[0]["saved"]
  /** Resolves once the page shows the saved profile. */
  onSaved: (user: User) => void | Promise<void>
  onClose: () => void
  /** Of what opened the form, which gets the focus back. */
  openerId: string
}

async function savePicture(file: File | null) {
  if (file) return setPicture(file)
  await removePicture()
  return getMe()
}

/** The form that changes the profile of the user where it is shown. */
export function EditProfile({ user, onSaved, onClose, openerId }: Props) {
  const text = useText()
  return (
    <InPlaceForm
      label={text.profile.edit}
      onClose={onClose}
      elementToFocus={() => document.getElementById(openerId)}
      className="w-full max-w-message"
    >
      <ProfileForm
        saved={user}
        onSubmit={async (profile, picture) => {
          await onSaved(await changeProfile(profile))
          // After the profile, whose fields the server can refuse.
          if (picture !== undefined) await onSaved(await savePicture(picture))
          onClose()
        }}
      />
    </InPlaceForm>
  )
}
