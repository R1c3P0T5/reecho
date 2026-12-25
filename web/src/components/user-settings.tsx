import { useState } from "react"

import type { User } from "@/api"
import { AppearanceSettings } from "@/components/appearance-settings"
import { ChangePassword } from "@/components/change-password"
import { OwnAgents } from "@/components/own-agents"
import { OwnSessions } from "@/components/own-sessions"
import { OwnTeams } from "@/components/own-teams"
import { PageHeading } from "@/components/page-heading"
import { RenameUser } from "@/components/rename-user"
import { SettingsSection } from "@/components/settings-section"
import { UntrustedText } from "@/components/untrusted-text"
import { agentsHeadingId } from "@/hooks/use-item-to-focus"
import { useText } from "@/i18n/language"

type Props = { user: User; onRenamed: (user: User) => void }

export function UserSettings({ user, onRenamed }: Props) {
  const text = useText()
  // A password change ends the other sessions, so their list loads again.
  const [passwordChanges, setPasswordChanges] = useState(0)
  return (
    <>
      <PageHeading>{text.userSettings}</PageHeading>
      <div className="page-main">
        <SettingsSection
          title={text.account}
          action={<RenameUser currentName={user.name} onRenamed={onRenamed} />}
        >
          <dl className="grid grid-cols-[auto_1fr] gap-x-8 gap-y-1">
            <dt className="text-muted-foreground">{text.name}</dt>
            <dd className="wrap-anywhere">
              <UntrustedText>{user.name}</UntrustedText>
            </dd>
            <dt className="text-muted-foreground">{text.role}</dt>
            <dd>{user.is_admin ? text.administrator : text.user}</dd>
          </dl>
        </SettingsSection>
        <AppearanceSettings />
        <OwnTeams teams={user.teams} />
        {user.teams.length > 0 && <OwnAgents user={user} />}
        <ChangePassword
          userName={user.name}
          agentListId={user.teams.length > 0 ? agentsHeadingId : undefined}
          onChanged={() => setPasswordChanges((count) => count + 1)}
        />
        <OwnSessions key={passwordChanges} />
      </div>
    </>
  )
}
