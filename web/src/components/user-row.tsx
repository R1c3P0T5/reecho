import { cn } from "cn"
import type { ReactNode } from "react"

import type { UserSummary } from "@/api"
import { DateTime } from "@/components/date-time"
import { MemberAvatar } from "@/components/member-avatar"
import { TableCell, TableRow } from "@/components/ui/table"
import { UntrustedText } from "@/components/untrusted-text"
import { UserActions } from "@/components/user-actions"
import { formatList } from "@/i18n/format-list"
import { useLanguage, useText } from "@/i18n/language"

type Props = {
  user: UserSummary
  isYou: boolean
  onChanged: () => Promise<void>
}

export function UserRow({ user, isYou, onChanged }: Props) {
  const text = useText().users
  const { language } = useLanguage()
  return (
    <TableRow
      role="row"
      className="@max-3xl:relative @max-3xl:block @max-3xl:px-2 @max-3xl:py-2 hover:bg-transparent"
    >
      <UserCell className="@max-3xl:pr-12">
        <span className="flex gap-1.5">
          <span className="flex h-lh shrink-0 items-center">
            <MemberAvatar userId={user.id} name={user.name} />
          </span>
          <span className="flex min-w-0 flex-wrap items-baseline gap-x-3">
            <span>
              <UntrustedText>{user.name}</UntrustedText>
              {isYou && (
                <span className="text-muted-foreground">{text.you}</span>
              )}
            </span>
            {user.is_admin && (
              <span className="text-muted-foreground">
                {text.administrator}
              </span>
            )}
            {user.disabled && (
              <span className="text-destructive">{text.disabled}</span>
            )}
          </span>
        </span>
      </UserCell>
      <UserCell
        label={user.teams.length ? text.columns.teams : undefined}
        className="text-muted-foreground @max-3xl:pr-12"
      >
        {user.teams.length ? (
          <UntrustedText>{formatList(user.teams, language)}</UntrustedText>
        ) : (
          text.noTeam
        )}
      </UserCell>
      <UserCell
        label={text.columns.invitedBy}
        className="text-muted-foreground"
      >
        {user.invited_by && (
          <UntrustedText>{user.invited_by.name}</UntrustedText>
        )}
      </UserCell>
      <UserCell
        label={text.columns.created}
        className="@3xl:text-right text-muted-foreground"
      >
        {user.created_at && <DateTime>{user.created_at}</DateTime>}
      </UserCell>
      <UserCell
        label={user.last_login_at ? text.columns.lastLogin : undefined}
        className="@3xl:text-right text-muted-foreground"
      >
        {user.last_login_at ? (
          <DateTime>{user.last_login_at}</DateTime>
        ) : (
          text.neverLoggedIn
        )}
      </UserCell>
      <UserCell className="@3xl:py-1 @3xl:text-right @max-3xl:absolute @max-3xl:top-1 @max-3xl:right-1">
        <UserActions user={user} isYou={isYou} onChanged={onChanged} />
      </UserCell>
    </TableRow>
  )
}

type CellProps = {
  /** Names the value where the row is stacked and no column header shows. */
  label?: string
  className: string
  children: ReactNode
}

function UserCell({ label, className, children }: CellProps) {
  return (
    <TableCell
      role="cell"
      className={cn(
        "wrap-anywhere whitespace-normal align-top @max-3xl:block @max-3xl:p-0 @max-3xl:empty:hidden",
        className
      )}
    >
      {label && children && (
        <span aria-hidden="true" className="@3xl:hidden">
          {label}{" "}
        </span>
      )}
      {children}
    </TableCell>
  )
}
