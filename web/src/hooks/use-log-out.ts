import { useState } from "react"

import { type RequestError, logOut as requestLogOut } from "@/api"

export function useLogOut(onLeave: () => void) {
  const [failure, setFailure] = useState<RequestError>()

  async function logOut() {
    setFailure(undefined)
    try {
      await requestLogOut()
      onLeave()
    } catch (error) {
      setFailure(error as RequestError)
    }
  }

  return { logOut, failure, dismiss: () => setFailure(undefined) }
}
