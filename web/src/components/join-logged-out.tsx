import { useState } from "react"

import type { User } from "@/api"
import { JoinWithLogin } from "@/components/join-with-login"
import { JoinWithNewAccount } from "@/components/join-with-new-account"

type Props = {
  token: string
  teamName: string
  /** The user was logged in until now, so they have an account. */
  sessionEnded: boolean
  onLoggedIn: (user: User) => void
  onJoined: (user: User) => void
}

export function JoinLoggedOut({
  token,
  teamName,
  sessionEnded,
  onLoggedIn,
  onJoined,
}: Props) {
  const [hasAccount, setHasAccount] = useState(sessionEnded)
  return hasAccount ? (
    <JoinWithLogin
      teamName={teamName}
      sessionEnded={sessionEnded}
      onLoggedIn={onLoggedIn}
      onNeedAccount={() => setHasAccount(false)}
    />
  ) : (
    <JoinWithNewAccount
      token={token}
      teamName={teamName}
      onJoined={onJoined}
      onHaveAccount={() => setHasAccount(true)}
    />
  )
}
