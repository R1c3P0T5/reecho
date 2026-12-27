import { Form } from "@base-ui/react/form"
import { useState } from "react"

import type { Profile, User } from "@/api"
import { BioField } from "@/components/bio-field"
import { DiscordNameField } from "@/components/discord-name-field"
import { FailureMessage } from "@/components/failure-message"
import { FormActions } from "@/components/form-actions"
import { FormFields } from "@/components/form-fields"
import { type PictureChoice, PictureField } from "@/components/picture-field"
import { ProfileLinksField } from "@/components/profile-links-field"
import { SpecialtyField } from "@/components/specialty-field"
import { readDiscordName } from "@/discord-name"
import { useFormSubmit } from "@/hooks/use-form-submit"
import { useUnsavedInput } from "@/hooks/use-unsaved-input"
import { useText } from "@/i18n/language"
import { enterAddress, readAddresses } from "@/profile-links"

type Props = {
  saved: Profile & Pick<User, "id" | "name" | "picture">
  onSubmit: (profile: Profile, picture: PictureChoice) => Promise<void>
}

export function ProfileForm({ saved, onSubmit }: Props) {
  const text = useText()
  const [original] = useState(saved)
  const [specialties, setSpecialties] = useState(original.specialties)
  const [bio, setBio] = useState(original.bio)
  const [links, setLinks] = useState(() =>
    original.links.map((address) => enterAddress(address))
  )
  const [discord, setDiscord] = useState(original.discord)
  const [picture, setPicture] = useState<PictureChoice>()
  const { submit, pending, fieldErrors, formFailure } = useFormSubmit(
    () =>
      onSubmit(
        {
          links: readAddresses(links),
          discord: readDiscordName(discord),
          specialties,
          bio,
        },
        picture
      ),
    { invalid_bio: "bio", invalid_discord_name: "discord" }
  )
  useUnsavedInput(
    () =>
      picture !== undefined ||
      bio !== original.bio ||
      readDiscordName(discord) !== original.discord ||
      // An address has no line breaks.
      readAddresses(links).join("\n") !== original.links.join("\n") ||
      specialties.length !== original.specialties.length ||
      specialties.some((each) => !original.specialties.includes(each))
  )

  return (
    <Form
      errors={fieldErrors}
      onFormSubmit={submit}
      className="flex flex-col gap-4"
    >
      <FormFields pending={pending}>
        <PictureField
          userId={saved.id}
          name={saved.name}
          saved={saved.picture}
          choice={picture}
          onChoose={setPicture}
        />
        <BioField value={bio} onChange={setBio} />
        <SpecialtyField chosen={specialties} onChange={setSpecialties} />
        <DiscordNameField value={discord} onChange={setDiscord} />
        <ProfileLinksField links={links} onChange={setLinks} />
      </FormFields>
      {formFailure && <FailureMessage failure={formFailure} />}
      <FormActions
        submitLabel={text.save}
        pendingLabel={text.saving}
        pending={pending}
      />
    </Form>
  )
}
