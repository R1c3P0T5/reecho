import { createContext, useContext } from "react"

import type { Flag, FlagStatus } from "@/api"

/** What the list of flags can ask for. */
export type FlagControl = {
  openFlagForm: () => void
  /** Asks for a note before the flag gets another status. */
  judge: (flag: Flag, flagText: string, to: FlagStatus) => void
  /** The ID of the flag that the user saved or judged last. */
  lastChanged?: string
}

export const FlagControlContext = createContext<FlagControl | null>(null)

export function useFlagControl() {
  const control = useContext(FlagControlContext)
  if (!control) throw new Error("no FlagControls above")
  return control
}
