import { Route, Routes } from "react-router"

import type { User } from "@/api"
import { BoardPage } from "@/components/board-page"
import { ChallengePage } from "@/components/challenge-page"
import { CompetitionInformationPage } from "@/components/competition-information-page"
import { Competitions } from "@/components/competitions"
import { CTFdConnectionPage } from "@/components/ctfd-connection-page"
import { DashboardPage } from "@/components/dashboard-page"
import { EditCTFdPage } from "@/components/edit-ctfd-page"
import { InvitePage } from "@/components/invite-page"
import { LoadingPage } from "@/components/loading-page"
import { Login } from "@/components/login"
import { MainFrame } from "@/components/main-frame"
import { PageNotFound } from "@/components/page-not-found"
import { SessionGate } from "@/components/session-gate"
import { SystemLogPage } from "@/components/system-log-page"
import { TeamActivityPage } from "@/components/team-activity-page"
import { TeamSettings } from "@/components/team-settings"
import { UserSettings } from "@/components/user-settings"
import { WriteupPage } from "@/components/writeup-page"
import {
  CompetitionsContext,
  useCompetitionsOfTeams,
} from "@/hooks/use-competitions-of-teams"
import { LateFailureContext, useLateFailures } from "@/hooks/use-late-failure"
import { PageAnswersContext, useAnswersFor } from "@/hooks/use-page-answers"
import { type SessionControl, useSession } from "@/hooks/use-session"

export function App() {
  const control = useSession()
  return (
    <Routes>
      <Route path="invite" element={<InvitePage control={control} />} />
      <Route
        path="*"
        element={
          <SessionGate
            control={control}
            whenLoggedOut={(expired) => (
              <Login expired={expired} onEnter={control.enter} />
            )}
          >
            {(user) => <Pages user={user} control={control} />}
          </SessionGate>
        }
      />
    </Routes>
  )
}

function Pages({ user, control }: { user: User; control: SessionControl }) {
  const { refresh, enter, leave } = control
  const competitions = useCompetitionsOfTeams(user.teams)
  const lateFailures = useLateFailures()
  const answers = useAnswersFor(user.id)
  if (!answers) return <LoadingPage />
  return (
    <CompetitionsContext value={competitions}>
      <LateFailureContext value={lateFailures}>
        <PageAnswersContext value={answers}>
          <Routes>
            <Route
              path="competitions/:competition"
              element={<BoardPage user={user} onLeave={leave} />}
            />
            <Route
              path="competitions/:competition/information"
              element={
                <CompetitionInformationPage user={user} onLeave={leave} />
              }
            />
            <Route
              path="competitions/:competition/ctfd"
              element={<CTFdConnectionPage user={user} onLeave={leave} />}
            />
            <Route
              path="competitions/:competition/ctfd/edit"
              element={<EditCTFdPage user={user} onLeave={leave} />}
            />
            <Route
              path="challenges/:challenge"
              element={<ChallengePage user={user} onLeave={leave} />}
            />
            <Route
              path="challenges/:challenge/writeup"
              element={<WriteupPage user={user} onLeave={leave} />}
            />
            <Route
              path="competitions/:competition/dashboard"
              element={<DashboardPage user={user} onLeave={leave} />}
            />
            <Route element={<MainFrame user={user} onLeave={leave} />}>
              <Route
                index
                element={
                  <Competitions teams={user.teams} onTeamCreated={refresh} />
                }
              />
              <Route
                path="teams/:handle/settings"
                element={<TeamSettings user={user} onTeamsChanged={refresh} />}
              />
              <Route
                path="teams/:handle/activity"
                element={<TeamActivityPage teams={user.teams} />}
              />
              <Route
                path="settings"
                element={<UserSettings user={user} onRenamed={enter} />}
              />
              <Route
                path="system/log"
                element={user.is_admin ? <SystemLogPage /> : <PageNotFound />}
              />
              <Route path="*" element={<PageNotFound />} />
            </Route>
          </Routes>
        </PageAnswersContext>
      </LateFailureContext>
    </CompetitionsContext>
  )
}
