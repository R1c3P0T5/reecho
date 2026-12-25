import type { UserSummary } from "@/api"
import { DateTime } from "@/components/date-time"
import { UntrustedText } from "@/components/untrusted-text"
import { UserActions } from "@/components/user-actions"
import { formatList } from "@/i18n/format-list"
import { useLanguage, useText } from "@/i18n/language"

type Props = {
  user: UserSummary
  isYou: boolean
  onChanged: () => Promise<void>
}

export function UserItem({ user, isYou, onChanged }: Props) {
  const text = useText().users
  const { language } = useLanguage()
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 py-2">
      <div className="wrap-anywhere">
        <p className="flex flex-wrap items-baseline gap-x-3">
          <span>
            <UntrustedText>{user.name}</UntrustedText>
            {isYou && <span className="text-muted-foreground">{text.you}</span>}
          </span>
          {user.is_admin && (
            <span className="text-muted-foreground">{text.administrator}</span>
          )}
          {user.disabled && (
            <span className="text-destructive">{text.disabled}</span>
          )}
        </p>
        <p className="text-muted-foreground">
          {user.teams.length ? (
            <UntrustedText>{formatList(user.teams, language)}</UntrustedText>
          ) : (
            text.noTeam
          )}
        </p>
        <p className="flex flex-wrap gap-x-4 text-muted-foreground">
          {user.invited_by && (
            <UntrustedText>
              {text.invitedBy(user.invited_by.name)}
            </UntrustedText>
          )}
          {user.created_at && (
            <span>
              {text.created} <DateTime>{user.created_at}</DateTime>
            </span>
          )}
          {user.last_login_at ? (
            <span>
              {text.lastLogin} <DateTime>{user.last_login_at}</DateTime>
            </span>
          ) : (
            <span>{text.neverLoggedIn}</span>
          )}
        </p>
      </div>
      <UserActions user={user} isYou={isYou} onChanged={onChanged} />
    </li>
  )
}
