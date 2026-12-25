import { createContext, useContext } from "react"

import type { Flag, FlagDetails, FlagStatus } from "@/api"

/** A change of status that waits for its note. */
export type FlagQuestion = { flag: Flag; flagText: string; to: FlagStatus }

/** What the list of flags can ask for. */
export type FlagControl = {
  isAdding: boolean
  openFlagForm: () => void
  closeFlagForm: () => void
  /** The flag that the user saved since the form opened. */
  savedFlag: () => string | undefined
  save: (details: FlagDetails) => Promise<void>
  /** At most one for each flag, by its ID. */
  questions: ReadonlyMap<string, FlagQuestion>
  /** Asks for a note before the flag gets another status. */
  judge: (flag: Flag, flagText: string, to: FlagStatus) => void
  answer: (question: FlagQuestion, note: string) => Promise<void>
  closeQuestion: (flagId: string) => void
  /** The ID of the flag that the user saved or judged last. */
  lastChanged?: string
}

export const FlagControlContext = createContext<FlagControl | null>(null)

export function useFlagControl() {
  const control = useContext(FlagControlContext)
  if (!control) throw new Error("no FlagControls above")
  return control
}
