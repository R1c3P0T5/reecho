import { PencilIcon } from "lucide-react"
import { useId, useState } from "react"

import type { Membership } from "@/api"
import { EditTeam } from "@/components/edit-team"
import { InPlaceForm } from "@/components/in-place-form"
import { PropertyRow } from "@/components/property-row"
import { SettingsSection } from "@/components/settings-section"
import { Button } from "@/components/ui/button"
import { UntrustedText } from "@/components/untrusted-text"
import { useText } from "@/i18n/language"

type Props = {
  team: Membership
  onEdited: (handle: string) => Promise<void>
}

/** The name and URL name of a team, and the form that changes them in their place. */
export function TeamNameSettings({ team, onEdited }: Props) {
  const text = useText()
  const [isEditing, setIsEditing] = useState(false)
  const editId = useId()
  const close = () => setIsEditing(false)

  if (isEditing) {
    return (
      <InPlaceForm
        label={text.editTeam}
        onClose={close}
        elementToFocus={() => document.getElementById(editId)}
        className="max-w-message"
      >
        <EditTeam team={team} onEdited={onEdited} onDone={close} />
      </InPlaceForm>
    )
  }
  return (
    <SettingsSection
      title={text.nameAndUrl}
      action={
        <Button
          id={editId}
          variant="outline"
          className="border-input"
          onClick={() => setIsEditing(true)}
        >
          <PencilIcon data-icon="inline-start" />
          {text.editTeam}
        </Button>
      }
    >
      <dl className="flex flex-col gap-1">
        <PropertyRow name={text.teamName}>
          <UntrustedText>{team.name}</UntrustedText>
        </PropertyRow>
        <PropertyRow name={text.handle}>
          <UntrustedText>{team.handle}</UntrustedText>
        </PropertyRow>
      </dl>
    </SettingsSection>
  )
}
