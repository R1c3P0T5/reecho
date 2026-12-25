import { useCallback, useEffect, useRef, useState } from "react"

import { getMe, onSessionError, type RequestError, type User } from "@/api"
import { endDraftSession, removeDrafts } from "@/drafts"
import { useAnyTeamEvents } from "@/hooks/use-team-events"
import { forgetVisits } from "@/known-competitions"
import { sessionUser, setSessionUser } from "@/session-user"
import { holdUploads, keepUploadsOf, removeUploads } from "@/uploads"

const membershipEvents = ["team_changed", "member_changed"] as const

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

  const changeUser = useCallback((user?: User) => {
    if (user?.id !== sessionUser()?.id) {
      endDraftSession()
      forgetVisits()
    }
    setSessionUser(user)
    if (user) keepUploadsOf(user.id)
  }, [])

  const check = useCallback(
    async (whenUnknown: "keep page" | "fail") => {
      const started = ++latestCheck.current
      const settle = (next: (current: Session) => Session) => {
        if (started === latestCheck.current) setSession(next)
      }
      try {
        const user = await getMe()
        // An answer that a newer check has overtaken tells nothing about the session.
        if (started === latestCheck.current) changeUser(user)
        settle(() => ({ state: "logged-in", user }))
      } catch (error) {
        const failure = error as RequestError
        if (failure.status === 401) {
          if (started === latestCheck.current) changeUser()
          return settle(endSession)
        }
        settle((current) =>
          whenUnknown === "fail" || current.state === "checking"
            ? { state: "failed", failure }
            : current
        )
      }
    },
    [changeUser]
  )

  /** Asks for the user and their teams after a change by someone else. */
  const recheck = useCallback(() => check("keep page"), [check])

  useEffect(() => {
    onSessionError((code) => {
      if (code === "unauthenticated") otherTabs.postMessage(code)
      recheck()
    })
    const follow = ({ data }: MessageEvent) => {
      if (data === "logged-out") {
        removeDrafts()
        removeUploads()
      }
      // Another account may own the cookie now.
      if (data === "logged-in") holdUploads()
      recheck()
    }
    otherTabs.addEventListener("message", follow)
    addEventListener("focus", recheck)
    recheck()
    return () => {
      otherTabs.removeEventListener("message", follow)
      removeEventListener("focus", recheck)
    }
  }, [recheck])

  useAnyTeamEvents(membershipEvents, recheck)

  function replace(next: Session) {
    latestCheck.current++
    setSession(next)
    otherTabs.postMessage(next.state)
  }

  /** Asks for the user and their teams after a change to them. */
  const refresh = useCallback(() => check("fail"), [check])

  return {
    session,
    refresh,
    retry: () => {
      setSession({ state: "checking" })
      refresh()
    },
    enter: (user: User) => {
      changeUser(user)
      replace({ state: "logged-in", user })
    },
    leave: () => {
      changeUser()
      removeDrafts()
      removeUploads()
      replace({ state: "logged-out", expired: false })
    },
  }
}

export type SessionControl = ReturnType<typeof useSession>
