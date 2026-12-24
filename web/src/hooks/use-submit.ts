import { useContext, useEffect, useState } from "react"

import type { RequestError } from "@/api"
import { DialogLock } from "@/hooks/use-dialog-lock"

export function useSubmit<Values>(action: (values: Values) => Promise<void>) {
  const [failure, setFailure] = useState<RequestError>()
  const [pending, setPending] = useState(false)

  const dialogLock = useContext(DialogLock)

  useEffect(() => {
    if (!dialogLock || !pending) return
    dialogLock.current = true
    return () => {
      dialogLock.current = false
    }
  }, [dialogLock, pending])

  async function submit(values: Values) {
    if (pending) return
    setPending(true)
    try {
      await action(values)
      // Earlier, it would keep the form from focusing the next refused field.
      setFailure(undefined)
    } catch (error) {
      setFailure(error as RequestError)
    }
    setPending(false)
  }

  return { submit, failure, pending }
}
