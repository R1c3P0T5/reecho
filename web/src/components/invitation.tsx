import { useState } from "react"
import { Navigate } from "react-router"

import { lookUpInvite, type User } from "@/api"
import { InviteProblem } from "@/components/invite-problem"
import { JoinAsUser } from "@/components/join-as-user"
import { JoinLoggedOut } from "@/components/join-logged-out"
import { LoadingFailedPage } from "@/components/loading-failed-page"
import { LoadingPage } from "@/components/loading-page"
import { SessionGate } from "@/components/session-gate"
import { useLoaded } from "@/hooks/use-loaded"
import type { SessionControl } from "@/hooks/use-session"
import { useText } from "@/i18n/language"

type Props = { token: string; control: SessionControl }

export function Invitation({ token, control }: Props) {
  const text = useText()
  const { loaded, retry } = useLoaded(lookUpInvite, token)
  const [joined, setJoined] = useState(false)

  if (joined) {
    return (
      <>
        <LoadingPage />
        <Navigate to="/" replace />
      </>
    )
  }
  if (loaded.state === "loading") return <LoadingPage />
  if (loaded.state === "failed") {
    const { failure } = loaded
    if (failure.code !== "unusable_invite") {
      return <LoadingFailedPage failure={failure} onRetry={retry} />
    }
    return <InviteProblem problem={text.inviteUnusable} />
  }

  function enterTeam(user: User) {
    setJoined(true)
    control.enter(user)
  }

  const teamName = loaded.value.team_name
  return (
    <SessionGate
      control={control}
      whenLoggedOut={(expired) => (
        <JoinLoggedOut
          sessionEnded={expired}
          token={token}
          teamName={teamName}
          onLoggedIn={control.enter}
          onJoined={enterTeam}
        />
      )}
    >
      {(user) => (
        <JoinAsUser
          token={token}
          teamName={teamName}
          user={user}
          onJoined={enterTeam}
          onLeave={control.leave}
        />
      )}
    </SessionGate>
  )
}
