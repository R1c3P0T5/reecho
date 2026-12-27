import { Navigate, Route, Routes } from "react-router"

import type { User } from "@/api"
import { AccountPage } from "@/components/account-page"
import { Announcements } from "@/components/announcements"
import { ApiTokensPage } from "@/components/api-tokens-page"
import { Board } from "@/components/board"
import { BoardPages } from "@/components/board-pages"
import { CaptainPage } from "@/components/captain-page"
import { ChallengePage } from "@/components/challenge-page"
import { CompetitionInformationPage } from "@/components/competition-information-page"
import { CompetitionPages } from "@/components/competition-pages"
import { CTFdConnection } from "@/components/ctfd-connection"
import { Dashboard } from "@/components/dashboard"
import { EditCTFd } from "@/components/edit-ctfd"
import { Home } from "@/components/home"
import { InvitePage } from "@/components/invite-page"
import { LeaveQuestion } from "@/components/leave-question"
import { LoadingPage } from "@/components/loading-page"
import { Login } from "@/components/login"
import { MainPages } from "@/components/main-pages"
import { MemberRoute } from "@/components/member-route"
import { NewCompetitionPage } from "@/components/new-competition-page"
import { NotificationsPage } from "@/components/notifications-page"
import { PageNotFound } from "@/components/page-not-found"
import { PreferencesPage } from "@/components/preferences-page"
import { ResetPasswordPage } from "@/components/reset-password-page"
import { SessionGate } from "@/components/session-gate"
import { SystemLogPage } from "@/components/system-log-page"
import { SystemStatusPage } from "@/components/system-status-page"
import { TeamActivityPage } from "@/components/team-activity-page"
import { TeamMembersPage } from "@/components/team-members-page"
import { TeamOverview } from "@/components/team-overview"
import { TeamRoute } from "@/components/team-route"
import { TeamSettingsPage } from "@/components/team-settings-page"
import { TeamTokensPage } from "@/components/team-tokens-page"
import { UsersPage } from "@/components/users-page"
import { WorkspaceFrame } from "@/components/workspace-frame"
import { WriteupPage } from "@/components/writeup-page"
import { Writeups } from "@/components/writeups"
import {
  CompetitionsContext,
  useCompetitionsOfTeams,
} from "@/hooks/use-competitions-of-teams"
import { LateFailureContext, useLateFailures } from "@/hooks/use-late-failure"
import {
  NotificationsContext,
  useNotificationFeed,
} from "@/hooks/use-notifications"
import { PageAnswersContext, useAnswersFor } from "@/hooks/use-page-answers"
import { type SessionControl, useSession } from "@/hooks/use-session"
import { useTeamPictures } from "@/hooks/use-team-pictures"
import {
  newCompetitionPath,
  teamActivityPath,
  teamMembersPath,
  teamPath,
  teamSettingsPath,
  teamTokensPath,
} from "@/team-handle"

export function App() {
  const control = useSession()
  return (
    <Routes>
      <Route path="invite" element={<InvitePage control={control} />} />
      <Route path="reset-password" element={<ResetPasswordPage />} />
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
  const notifications = useNotificationFeed(user)
  const answers = useAnswersFor(user.id)
  useTeamPictures(user.teams)
  if (!answers) return <LoadingPage />
  return (
    <CompetitionsContext value={competitions}>
      <LateFailureContext value={lateFailures}>
        <PageAnswersContext value={answers}>
          <LeaveQuestion />
          <NotificationsContext value={notifications}>
            <Routes>
              <Route
                element={
                  <WorkspaceFrame
                    user={user}
                    onLeave={leave}
                    onTeamsChanged={refresh}
                  />
                }
              >
                <Route element={<CompetitionPages user={user} />}>
                  {competitionRoutes("competitions/:competition")}
                  {competitionRoutes("teams/:handle/competitions/:competition")}
                  <Route
                    path="challenges/:challenge"
                    element={<ChallengePage />}
                  />
                  <Route
                    path="challenges/:challenge/writeup"
                    element={<WriteupPage />}
                  />
                </Route>
                <Route element={<MainPages />}>
                  <Route
                    index
                    element={<Home user={user} onTeamsChanged={refresh} />}
                  />
                  <Route
                    path="teams/:handle"
                    element={
                      <TeamRoute teams={user.teams} pathOf={teamPath}>
                        {(team) => <TeamOverview team={team} />}
                      </TeamRoute>
                    }
                  />
                  <Route
                    path="teams/:handle/new-competition"
                    element={
                      <TeamRoute teams={user.teams} pathOf={newCompetitionPath}>
                        {(team) => <NewCompetitionPage team={team} />}
                      </TeamRoute>
                    }
                  />
                  <Route
                    path="teams/:handle/members"
                    element={
                      <TeamRoute teams={user.teams} pathOf={teamMembersPath}>
                        {(team) => (
                          <TeamMembersPage
                            team={team}
                            user={user}
                            onTeamsChanged={refresh}
                          />
                        )}
                      </TeamRoute>
                    }
                  />
                  <Route
                    path="teams/:handle/members/:name"
                    element={
                      <MemberRoute user={user} onAccountChanged={enter} />
                    }
                  />
                  <Route
                    path="teams/:handle/tokens"
                    element={
                      <TeamRoute teams={user.teams} pathOf={teamTokensPath}>
                        {(team) => (
                          <CaptainPage team={team}>
                            <TeamTokensPage team={team} />
                          </CaptainPage>
                        )}
                      </TeamRoute>
                    }
                  />
                  <Route
                    path="teams/:handle/activity"
                    element={
                      <TeamRoute teams={user.teams} pathOf={teamActivityPath}>
                        {(team) => <TeamActivityPage team={team} />}
                      </TeamRoute>
                    }
                  />
                  <Route
                    path="teams/:handle/settings"
                    element={
                      <TeamRoute teams={user.teams} pathOf={teamSettingsPath}>
                        {(team) => (
                          <CaptainPage team={team}>
                            <TeamSettingsPage
                              team={team}
                              onTeamsChanged={refresh}
                            />
                          </CaptainPage>
                        )}
                      </TeamRoute>
                    }
                  />
                  <Route
                    path="settings"
                    element={<Navigate to="/settings/account" replace />}
                  />
                  <Route
                    path="settings/account"
                    element={
                      <AccountPage user={user} onAccountChanged={enter} />
                    }
                  />
                  <Route
                    path="settings/preferences"
                    element={<PreferencesPage userId={user.id} />}
                  />
                  <Route
                    path="settings/tokens"
                    element={<ApiTokensPage user={user} />}
                  />
                  <Route
                    path="settings/system/status"
                    element={
                      user.is_admin ? <SystemStatusPage /> : <PageNotFound />
                    }
                  />
                  <Route
                    path="settings/system/users"
                    element={
                      user.is_admin ? (
                        <UsersPage
                          userId={user.id}
                          onOwnAccountChanged={refresh}
                        />
                      ) : (
                        <PageNotFound />
                      )
                    }
                  />
                  <Route
                    path="settings/system/log"
                    element={
                      user.is_admin ? <SystemLogPage /> : <PageNotFound />
                    }
                  />
                  <Route path="notifications" element={<NotificationsPage />} />
                  <Route path="*" element={<PageNotFound />} />
                </Route>
              </Route>
            </Routes>
          </NotificationsContext>
        </PageAnswersContext>
      </LateFailureContext>
    </CompetitionsContext>
  )
}

function competitionRoutes(path: string) {
  return (
    <>
      <Route path={path} element={<BoardPages />}>
        <Route index element={<Board />} />
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="announcements" element={<Announcements />} />
        <Route path="writeups" element={<Writeups />} />
        <Route path="connection" element={<CTFdConnection />} />
        <Route path="connection/edit" element={<EditCTFd />} />
      </Route>
      <Route
        path={`${path}/information`}
        element={<CompetitionInformationPage />}
      />
    </>
  )
}
