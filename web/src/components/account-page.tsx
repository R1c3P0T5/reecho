import { useState } from "react"

import type { User } from "@/api"
import { AccountInformation } from "@/components/account-information"
import { ChangePassword } from "@/components/change-password"
import { OwnSessions } from "@/components/own-sessions"
import { OwnTeams } from "@/components/own-teams"
import { PageHeading } from "@/components/page-heading"
import { apiTokensHeadingId } from "@/hooks/use-item-to-focus"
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
        <AccountInformation user={user} onRenamed={onRenamed} />
        <OwnTeams teams={user.teams} />
        <ChangePassword
          userName={user.name}
          apiTokenListPath={
            user.teams.length > 0
              ? `/settings/tokens#${apiTokensHeadingId}`
              : undefined
          }
          onChanged={() => setPasswordChanges((count) => count + 1)}
        />
        <OwnSessions key={passwordChanges} />
      </div>
    </>
  )
}
