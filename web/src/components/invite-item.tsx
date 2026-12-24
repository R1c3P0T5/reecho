import type { Invite } from "@/api"
import { DateTime } from "@/components/date-time"
import { DeleteInvite } from "@/components/delete-invite"
import { UntrustedText } from "@/components/untrusted-text"
import { itemId } from "@/hooks/use-item-to-focus"
import { useText } from "@/i18n/language"

type Props = {
  invite: Invite
  onDeleted: () => Promise<void>
}

export function InviteItem({ invite, onDeleted }: Props) {
  const text = useText()
  const expiry = (
    <>
      {text.expires} <DateTime>{invite.expires_at}</DateTime>
    </>
  )
  return (
    <li
      id={itemId("invite", invite.id)}
      className="flex items-center justify-between gap-4 py-2"
    >
      <div className="wrap-anywhere">
        <p>
          {invite.name ? <UntrustedText>{invite.name}</UntrustedText> : expiry}
        </p>
        <div className="flex flex-wrap gap-x-4 text-muted-foreground">
          {invite.name && <p>{expiry}</p>}
          <p>{text.usesLeft(invite.uses_left)}</p>
          <p>
            <UntrustedText>
              {text.createdBy(invite.created_by.name)}
            </UntrustedText>
          </p>
        </div>
      </div>
      <DeleteInvite invite={invite} onDeleted={onDeleted} />
    </li>
  )
}
