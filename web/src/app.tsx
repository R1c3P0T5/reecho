import { Route, Routes } from "react-router"

import type { User } from "@/api"
import { Competitions } from "@/components/competitions"
import { Frame } from "@/components/frame"
import { Login } from "@/components/login"
import { PageNotFound } from "@/components/page-not-found"
import { SessionGate } from "@/components/session-gate"
import { TeamSettings } from "@/components/team-settings"
import { UserSettings } from "@/components/user-settings"
import { type SessionControl, useSession } from "@/hooks/use-session"

export function App() {
  const control = useSession()
  return (
    <SessionGate
      control={control}
      whenLoggedOut={(expired) => (
        <Login expired={expired} onEnter={control.enter} />
      )}
    >
      {(user) => <Pages user={user} control={control} />}
    </SessionGate>
  )
}

function Pages({ user, control }: { user: User; control: SessionControl }) {
  const { refresh, leave } = control
  return (
    <Routes>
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
