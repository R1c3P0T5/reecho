import { useCallback, useEffect, useRef, useState } from "react"

import { getMe, onSessionError, type RequestError, type User } from "@/api"

type Session =
  | { state: "checking" }
  | { state: "failed"; failure: RequestError }
  | { state: "logged-out"; expired: boolean }
  | { state: "logged-in"; user: User }

// All tabs share the session cookie.
const otherTabs = new BroadcastChannel("reecho-session")

function endSession(session: Session): Session {
  if (session.state === "logged-out") return session
  return { state: "logged-out", expired: session.state === "logged-in" }
}

export function useSession() {
  const [session, setSession] = useState<Session>({ state: "checking" })
  const latestCheck = useRef(0)

  const check = useCallback(async () => {
    const started = ++latestCheck.current
    const settle = (next: (current: Session) => Session) => {
      if (started === latestCheck.current) setSession(next)
    }
    try {
      const user = await getMe()
      settle(() => ({ state: "logged-in", user }))
    } catch (error) {
      const failure = error as RequestError
      if (failure.status === 401) return settle(endSession)
      settle((current) =>
        current.state === "checking" ? { state: "failed", failure } : current
      )
    }
  }, [])

  useEffect(() => {
    onSessionError((code) => {
      if (code === "unauthenticated") otherTabs.postMessage(code)
      check()
    })
    otherTabs.addEventListener("message", check)
    addEventListener("focus", check)
    check()
    return () => {
      otherTabs.removeEventListener("message", check)
      removeEventListener("focus", check)
    }
  }, [check])

  function replace(next: Session) {
    latestCheck.current++
    setSession(next)
    otherTabs.postMessage(next.state)
  }

  return {
    session,
    retry: () => {
      setSession({ state: "checking" })
      check()
    },
    enter: (user: User) => replace({ state: "logged-in", user }),
    leave: () => replace({ state: "logged-out", expired: false }),
  }
}
