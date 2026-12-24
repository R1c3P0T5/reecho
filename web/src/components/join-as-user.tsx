import { Link } from "react-router"

import { joinTeam, type User } from "@/api"
import { CenteredPage } from "@/components/centered-page"
import { FailureMessage } from "@/components/failure-message"
import { InvitedTeam } from "@/components/invited-team"
import { PendingButton } from "@/components/pending-button"
import { Button, buttonVariants } from "@/components/ui/button"
import { UntrustedText } from "@/components/untrusted-text"
import { useLogOut } from "@/hooks/use-log-out"
import { useSubmit } from "@/hooks/use-submit"
import { useText } from "@/i18n/language"

const focus = (link: HTMLAnchorElement | null) => link?.focus()

type Props = {
  token: string
  teamName: string
  user: User
  onJoined: (user: User) => void
  onLeave: () => void
}

export function JoinAsUser({
  token,
  teamName,
  user,
  onJoined,
  onLeave,
}: Props) {
  const text = useText()
  const { submit, failure, pending } = useSubmit<void>(async () =>
    onJoined(await joinTeam(token))
  )
  const { logOut, failure: logOutFailure } = useLogOut(onLeave)
  const isMember = failure?.code === "already_member"

  return (
    <CenteredPage
      title={text.invitation.title}
      description={text.invitation.asUser}
    >
      <InvitedTeam name={teamName} />
      <p className="wrap-anywhere">
        {text.account} <UntrustedText>{user.name}</UntrustedText>
      </p>
      <div className="flex flex-col gap-2">
        {failure && !pending && <FailureMessage failure={failure} />}
        {isMember ? (
          // Takes the place and the focus of the button.
          <Link
            to="/"
            ref={focus}
            className={buttonVariants({
              size: "lg",
              className: "max-md:min-h-10",
            })}
          >
            {text.toCompetitions}
          </Link>
        ) : (
          <PendingButton
            label={text.invitation.join}
            pendingLabel={text.invitation.joining}
            pending={pending}
            autoFocus
            onClick={() => submit()}
          />
        )}
        <Button variant="ghost" size="lg" onClick={logOut}>
          {text.invitation.otherAccount}
        </Button>
        {logOutFailure && (
          <FailureMessage
            failure={logOutFailure}
            operation={text.logOutFailed}
          />
        )}
      </div>
    </CenteredPage>
  )
}
