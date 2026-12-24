import type { User } from "@/api"
import { CenteredPage } from "@/components/centered-page"
import { PasswordForm } from "@/components/password-form"
import { Button } from "@/components/ui/button"
import { UntrustedText } from "@/components/untrusted-text"
import { useLogOut } from "@/hooks/use-log-out"
import { describeFailure } from "@/i18n/describe-failure"
import { useText } from "@/i18n/language"

type Props = { user: User; onChanged: () => void; onLeave: () => void }

export function RequiredPasswordChange({ user, onChanged, onLeave }: Props) {
  const text = useText()
  const { logOut, failure } = useLogOut(onLeave)

  return (
    <CenteredPage
      title={text.requiredChange.title}
      description={text.requiredChange.reason}
    >
      <p className="wrap-anywhere">
        {text.account} <UntrustedText>{user.name}</UntrustedText>
      </p>
      <PasswordForm
        userName={user.name}
        submitLabel={text.requiredChange.submit}
        autoFocus
        onChanged={onChanged}
        secondaryAction={
          <Button variant="ghost" size="lg" onClick={logOut}>
            {text.logOut}
          </Button>
        }
      />
      {failure && (
        <p role="alert" className="text-destructive">
          {text.logOutFailed} {describeFailure(failure, text)}
        </p>
      )}
    </CenteredPage>
  )
}
