import { useState } from "react"

import type { User } from "@/api"
import { ChangePassword } from "@/components/change-password"
import { OwnSessions } from "@/components/own-sessions"
import { OwnTeams } from "@/components/own-teams"
import { PageHeading } from "@/components/page-heading"
import { RenameUser } from "@/components/rename-user"
import { UntrustedText } from "@/components/untrusted-text"
import { agentsHeadingId } from "@/hooks/use-item-to-focus"
import { useText } from "@/i18n/language"

type Props = { user: User; onRenamed: (user: User) => void }

export function AccountPage({ user, onRenamed }: Props) {
  const text = useText()
  // A password change ends the other sessions, so their list loads again.
  const [passwordChanges, setPasswordChanges] = useState(0)
  return (
    <>
      <PageHeading>{text.account}</PageHeading>
      <div className="page-main">
        <div className="flex max-w-list flex-wrap items-start justify-between gap-x-4 gap-y-2 xl:max-w-none">
          <dl className="grid grid-cols-[auto_1fr] gap-x-8 gap-y-1">
            <dt className="text-muted-foreground">{text.name}</dt>
            <dd className="wrap-anywhere">
              <UntrustedText>{user.name}</UntrustedText>
            </dd>
            <dt className="text-muted-foreground">{text.role}</dt>
            <dd>{user.is_admin ? text.administrator : text.user}</dd>
          </dl>
          <div className="ml-auto">
            <RenameUser currentName={user.name} onRenamed={onRenamed} />
          </div>
        </div>
        <OwnTeams teams={user.teams} />
        <ChangePassword
          userName={user.name}
          agentListPath={
            user.teams.length > 0
              ? `/settings/agents#${agentsHeadingId}`
              : undefined
          }
          onChanged={() => setPasswordChanges((count) => count + 1)}
        />
        <OwnSessions key={passwordChanges} />
      </div>
    </>
  )
}
