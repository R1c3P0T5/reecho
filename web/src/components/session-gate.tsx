import { Fragment, type ReactNode } from "react"

import type { User } from "@/api"
import { LoadingFailedPage } from "@/components/loading-failed-page"
import { LoadingPage } from "@/components/loading-page"
import { RequiredPasswordChange } from "@/components/required-password-change"
import type { SessionControl } from "@/hooks/use-session"

type Props = {
  control: SessionControl
  whenLoggedOut: (expired: boolean) => ReactNode
  /** Shown to a user who may use Reecho. */
  children: (user: User) => ReactNode
}

export function SessionGate({ control, whenLoggedOut, children }: Props) {
  const { session, retry, enter, leave } = control

  if (session.state === "checking") return <LoadingPage />
  if (session.state === "failed") {
    return <LoadingFailedPage failure={session.failure} onRetry={retry} />
  }
  if (session.state === "logged-out") return whenLoggedOut(session.expired)
  const { user } = session
  if (user.password_change_required) {
    return (
      <RequiredPasswordChange
        key={user.id}
        user={user}
        onChanged={() => enter({ ...user, password_change_required: false })}
        onLeave={leave}
      />
    )
  }
  // Nothing of one account may stay for the next.
  return <Fragment key={user.id}>{children(user)}</Fragment>
}
