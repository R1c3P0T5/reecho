import { useState } from "react"

import type { RequestError } from "@/api"

export function useSubmit<Values>(action: (values: Values) => Promise<void>) {
  const [failure, setFailure] = useState<RequestError>()
  const [pending, setPending] = useState(false)

  async function submit(values: Values) {
    if (pending) return
    setPending(true)
    try {
      await action(values)
      setFailure(undefined)
    } catch (error) {
      setFailure(error as RequestError)
    }
    setPending(false)
  }

  return { submit, failure, pending }
}
