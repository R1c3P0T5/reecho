import type { User } from "@/api"
import { ChangePassword } from "@/components/change-password"
import { OwnTeams } from "@/components/own-teams"
import { PageHeading } from "@/components/page-heading"
import { UntrustedText } from "@/components/untrusted-text"
import { useText } from "@/i18n/language"

export function UserSettings({ user }: { user: User }) {
  const text = useText()
  return (
    <>
      <PageHeading>{text.userSettings}</PageHeading>
      <div className="page-main">
        <section className="flex flex-col gap-2">
          <h2 className="font-medium">{text.account}</h2>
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
        <ChangePassword userName={user.name} />
      </div>
    </>
  )
}
