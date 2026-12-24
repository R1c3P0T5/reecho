import type { User } from "@/api"
import { ChangePassword } from "@/components/change-password"
import { OwnAgents } from "@/components/own-agents"
import { OwnTeams } from "@/components/own-teams"
import { PageHeading } from "@/components/page-heading"
import { RenameUser } from "@/components/rename-user"
import { UntrustedText } from "@/components/untrusted-text"
import { agentsHeadingId } from "@/hooks/use-item-to-focus"
import { useText } from "@/i18n/language"

type Props = { user: User; onRenamed: (user: User) => void }

export function UserSettings({ user, onRenamed }: Props) {
  const text = useText()
  return (
    <>
      <PageHeading>{text.userSettings}</PageHeading>
      <div className="page-main">
        <section className="flex max-w-list flex-col gap-2 xl:max-w-none">
          <div className="section-header">
            <h2 className="font-medium">{text.account}</h2>
            <RenameUser currentName={user.name} onRenamed={onRenamed} />
          </div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-8 gap-y-1">
            <dt className="text-muted-foreground">{text.name}</dt>
            <dd className="wrap-anywhere">
              <UntrustedText>{user.name}</UntrustedText>
            </dd>
            <dt className="text-muted-foreground">{text.role}</dt>
            <dd>{user.is_admin ? text.administrator : text.user}</dd>
          </dl>
        </section>
        <OwnTeams teams={user.teams} />
        {user.teams.length > 0 && <OwnAgents user={user} />}
        <ChangePassword
          userName={user.name}
          agentListId={user.teams.length > 0 ? agentsHeadingId : undefined}
        />
      </div>
    </>
  )
}
