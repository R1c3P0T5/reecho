import { PencilIcon } from "lucide-react"
import { useId, useState } from "react"

import type { Membership } from "@/api"
import { ButtonLink } from "@/components/button-link"
import { EditTeam } from "@/components/edit-team"
import { InPlaceForm } from "@/components/in-place-form"
import { PageHeading } from "@/components/page-heading"
import { Button } from "@/components/ui/button"
import { UntrustedText } from "@/components/untrusted-text"
import { useText } from "@/i18n/language"
import { teamActivityPath } from "@/team-handle"

type Props = {
  team: Membership
  onEdited: (handle: string) => Promise<void>
}

/** The name of a team, and the form that changes it and the ID in its place. */
export function TeamInformation({ team, onEdited }: Props) {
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
        <h1 className="sr-only">
          <UntrustedText>{team.name}</UntrustedText>
        </h1>
        <EditTeam team={team} onEdited={onEdited} onDone={close} />
      </InPlaceForm>
    )
  }
  return (
    <div className="flex max-w-list items-start justify-between gap-4 xl:max-w-none">
      <div className="flex min-w-0 flex-col gap-1">
        <PageHeading>{team.name}</PageHeading>
        <p className="text-muted-foreground">{text.teamSettings}</p>
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        <ButtonLink to={teamActivityPath(team.handle)} size="default">
          {text.teamActivity.link}
        </ButtonLink>
        {team.role === "captain" && (
          <Button
            id={editId}
            variant="outline"
            className="border-input"
            onClick={() => setIsEditing(true)}
          >
            <PencilIcon data-icon="inline-start" />
            {text.editTeam}
          </Button>
        )}
      </div>
    </div>
  )
}
