import { useRef, useState } from "react"

import {
  currentDraftSession,
  readDraft,
  removeDraft,
  storeDraft,
} from "@/drafts"
import { useViewer } from "@/hooks/use-viewer"

/** Keeps the fields of a form as typed until they are sent or the user logs out, even when the form goes away or the page reloads. */
export function useDraft<Fields>(subject: string) {
  // Someone else can log in without a reload.
  const key = `${useViewer().id} ${subject}`
  const [session] = useState(currentDraftSession)
  const [initial] = useState(() => readDraft<Fields>(key))
  const latest = useRef(initial)
  return {
    initial,
    keep: (changes: Partial<Fields>) => {
      latest.current = { ...latest.current, ...changes }
      storeDraft(key, latest.current, session)
    },
    forget: () => removeDraft(key, latest.current),
  }
}
