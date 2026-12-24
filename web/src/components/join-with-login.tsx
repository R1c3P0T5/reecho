import type { User } from "@/api"
import { CenteredPage } from "@/components/centered-page"
import { InvitedTeam } from "@/components/invited-team"
import { LoginForm } from "@/components/login-form"
import { Button } from "@/components/ui/button"
import { useText } from "@/i18n/language"

type Props = {
  teamName: string
  /** The user was logged in until now. */
  sessionEnded: boolean
  onLoggedIn: (user: User) => void
  onNeedAccount: () => void
}

export function JoinWithLogin({
  teamName,
  sessionEnded,
  onLoggedIn,
  onNeedAccount,
}: Props) {
  const text = useText()
  return (
    <CenteredPage
      title={text.invitation.title}
      description={
        sessionEnded ? text.sessionEnded : text.invitation.existingAccount
      }
    >
      <InvitedTeam name={teamName} />
      <div className="flex flex-col gap-2">
        <LoginForm onEnter={onLoggedIn} />
        <Button variant="ghost" size="lg" onClick={onNeedAccount}>
          {text.invitation.needAccount}
        </Button>
      </div>
    </CenteredPage>
  )
}
