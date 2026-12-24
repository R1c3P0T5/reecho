import { Route, Routes } from "react-router"

import { Competitions } from "@/components/competitions"
import { Frame } from "@/components/frame"
import { LoadingFailedPage } from "@/components/loading-failed-page"
import { LoadingPage } from "@/components/loading-page"
import { Login } from "@/components/login"
import { PageNotFound } from "@/components/page-not-found"
import { RequiredPasswordChange } from "@/components/required-password-change"
import { TeamSettings } from "@/components/team-settings"
import { UserSettings } from "@/components/user-settings"
import { useSession } from "@/hooks/use-session"

export function App() {
  const { session, retry, refresh, enter, leave } = useSession()

  if (session.state === "checking") return <LoadingPage />
  if (session.state === "failed") {
    return <LoadingFailedPage failure={session.failure} onRetry={retry} />
  }
  if (session.state === "logged-out") {
    return <Login expired={session.expired} onEnter={enter} />
  }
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
  return (
    // Nothing of one account may stay for the next.
    <Routes key={user.id}>
      <Route element={<Frame user={user} onLeave={leave} />}>
        <Route
          index
          element={<Competitions teams={user.teams} onTeamCreated={refresh} />}
        />
        <Route
          path="teams/:team/settings"
          element={<TeamSettings user={user} onTeamsChanged={refresh} />}
        />
        <Route path="settings" element={<UserSettings user={user} />} />
        <Route path="*" element={<PageNotFound />} />
      </Route>
    </Routes>
  )
}
