import { PencilIcon } from "lucide-react"
import { useId, useState } from "react"

import type { User } from "@/api"
import { InPlaceForm } from "@/components/in-place-form"
import { RenameUser } from "@/components/rename-user"
import { Button } from "@/components/ui/button"
import { UntrustedText } from "@/components/untrusted-text"
import { useText } from "@/i18n/language"

type Props = { user: User; onRenamed: (user: User) => void }

/** The name and role of the user, and the form that changes the name in their place. */
export function AccountInformation({ user, onRenamed }: Props) {
  const text = useText()
  const [isRenaming, setIsRenaming] = useState(false)
  const renameId = useId()
  const close = () => setIsRenaming(false)

  if (isRenaming) {
    return (
      <InPlaceForm
        label={text.changeName}
        onClose={close}
        elementToFocus={() => document.getElementById(renameId)}
        className="max-w-message"
      >
        <RenameUser
          currentName={user.name}
          onRenamed={onRenamed}
          onDone={close}
        />
      </InPlaceForm>
    )
  }
  return (
    <div className="flex max-w-list flex-wrap items-start justify-between gap-x-4 gap-y-2 xl:max-w-none">
      <dl className="grid grid-cols-[auto_1fr] gap-x-8 gap-y-1">
        <dt className="text-muted-foreground">{text.name}</dt>
        <dd className="wrap-anywhere">
          <UntrustedText>{user.name}</UntrustedText>
        </dd>
        <dt className="text-muted-foreground">{text.role}</dt>
        <dd>{user.is_admin ? text.administrator : text.user}</dd>
      </dl>
      <Button
        id={renameId}
        variant="ghost"
        className="ml-auto"
        onClick={() => setIsRenaming(true)}
      >
        <PencilIcon data-icon="inline-start" />
        {text.changeName}
      </Button>
    </div>
  )
}
