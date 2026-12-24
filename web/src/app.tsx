import { Login } from "@/components/login"
import { productName } from "@/components/page-title"
import { RequiredPasswordChange } from "@/components/required-password-change"
import { ServerStatus } from "@/components/server-status"
import { SessionCheck } from "@/components/session-check"
import { SessionFailure } from "@/components/session-failure"
import { ThemeSwitch } from "@/components/theme-switch"
import { useSession } from "@/hooks/use-session"

export function App() {
  const { session, retry, enter, leave } = useSession()

  if (session.state === "checking") return <SessionCheck />
  if (session.state === "failed") {
    return <SessionFailure failure={session.failure} onRetry={retry} />
  }
  if (session.state === "logged-out") {
    return <Login expired={session.expired} onEnter={enter} />
  }
  const { user } = session
  if (user.password_change_required) {
    return (
      <RequiredPasswordChange
        user={user}
        onChanged={() => enter({ ...user, password_change_required: false })}
        onLeave={leave}
      />
    )
  }
  return (
    <>
      <title>{productName}</title>
      <header className="flex h-12 items-center justify-between border-b px-4 sm:px-6">
        <h1 className="font-semibold text-base">{productName}</h1>
        <ThemeSwitch />
      </header>
      <main className="p-4 sm:p-6">
        <ServerStatus />
      </main>
    </>
  )
}
