import { useEffect, useState } from "react"

import {
  getMe,
  onSessionError,
  type RequestError,
  type SessionErrorCode,
  type User,
} from "@/api"

type Session =
  | { state: "checking" }
  | { state: "failed"; failure: RequestError }
  | { state: "logged-out"; expired: boolean }
  | { state: "logged-in"; user: User }

async function loadSession(): Promise<Session> {
  try {
    return { state: "logged-in", user: await getMe() }
  } catch (error) {
    const failure = error as RequestError
    return failure.status === 401
      ? { state: "logged-out", expired: false }
      : { state: "failed", failure }
  }
}

function afterError(session: Session, code: SessionErrorCode): Session {
  if (session.state !== "logged-in") return session
  if (code === "unauthenticated") return { state: "logged-out", expired: true }
  return {
    ...session,
    user: { ...session.user, password_change_required: true },
  }
}

export function useSession() {
  const [session, setSession] = useState<Session>({ state: "checking" })

  useEffect(() => {
    onSessionError((code) => setSession((current) => afterError(current, code)))
    loadSession().then(setSession)
  }, [])

  return {
    session,
    retry: () => {
      setSession({ state: "checking" })
      loadSession().then(setSession)
    },
    enter: (user: User) => setSession({ state: "logged-in", user }),
    leave: () => setSession({ state: "logged-out", expired: false }),
  }
}
