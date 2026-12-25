import { useState } from "react"
import { Navigate } from "react-router"

import { lookUpInvite, type User } from "@/api"
import { JoinAsUser } from "@/components/join-as-user"
import { JoinLoggedOut } from "@/components/join-logged-out"
import { LinkProblem } from "@/components/link-problem"
import { LoadingFailedPage } from "@/components/loading-failed-page"
import { LoadingPage } from "@/components/loading-page"
import { SessionGate } from "@/components/session-gate"
import { useLoaded } from "@/hooks/use-loaded"
import type { SessionControl } from "@/hooks/use-session"
import { useText } from "@/i18n/language"
import { teamPath } from "@/team-handle"

type Props = { token: string; control: SessionControl }

export function Invitation({ token, control }: Props) {
  const text = useText()
  const { loaded, retry } = useLoaded(lookUpInvite, token)
  const [joinedPath, setJoinedPath] = useState<string>()

  if (joinedPath) {
    return (
      <>
        <LoadingPage />
        <Navigate to={joinedPath} replace />
      </>
    )
  }
  if (loaded.state === "loading") return <LoadingPage />
  if (loaded.state === "failed") {
    const { failure } = loaded
    if (failure.code !== "unusable_invite") {
      return <LoadingFailedPage failure={failure} onRetry={retry} />
    }
    return <LinkProblem problem={text.inviteUnusable} />
  }

  /** `before` is the user as they were, unset for a new account. */
  function enterTeam(user: User, before?: User) {
    const team = user.teams.find(
      ({ id }) => !before?.teams.some((team) => team.id === id)
    )
    setJoinedPath(team ? teamPath(team.handle) : "/")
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
          onJoined={(joined) => enterTeam(joined)}
        />
      )}
    >
      {(user) => (
        <JoinAsUser
          token={token}
          teamName={teamName}
          user={user}
          onJoined={(joined) => enterTeam(joined, user)}
          onLeave={control.leave}
        />
      )}
    </SessionGate>
  )
}
