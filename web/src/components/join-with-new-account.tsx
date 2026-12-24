import type { User } from "@/api"
import { CenteredPage } from "@/components/centered-page"
import { InvitedTeam } from "@/components/invited-team"
import { NewAccountForm } from "@/components/new-account-form"
import { Button } from "@/components/ui/button"
import { useText } from "@/i18n/language"

type Props = {
  token: string
  teamName: string
  onJoined: (user: User) => void
  onHaveAccount: () => void
}

export function JoinWithNewAccount({
  token,
  teamName,
  onJoined,
  onHaveAccount,
}: Props) {
  const text = useText()
  return (
    <CenteredPage
      title={text.invitation.title}
      description={text.invitation.newAccount}
    >
      <InvitedTeam name={teamName} />
      <div className="flex flex-col gap-2">
        <NewAccountForm token={token} onJoined={onJoined} />
        <Button variant="ghost" size="lg" onClick={onHaveAccount}>
          {text.invitation.haveAccount}
        </Button>
      </div>
    </CenteredPage>
  )
}
