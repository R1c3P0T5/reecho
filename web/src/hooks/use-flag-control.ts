import { createContext, useContext } from "react"

/** What the list of flags can ask for. */
export type FlagControl = {
  openFlagForm: () => void
  /** The ID of the flag that the user saved last. */
  lastChanged?: string
}

export const FlagControlContext = createContext<FlagControl | null>(null)

export function useFlagControl() {
  const control = useContext(FlagControlContext)
  if (!control) throw new Error("no FlagControls above")
  return control
}
