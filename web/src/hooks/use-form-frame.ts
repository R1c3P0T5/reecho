import { createContext, useContext } from "react"

/** What the dialog or block around a form does for its buttons. */
export type FormFrame = {
  cancel: () => void
  /** A form in place has its buttons where its text starts. */
  isInPlace: boolean
}

export const FormFrameContext = createContext<FormFrame | null>(null)

export function useFormFrame() {
  const frame = useContext(FormFrameContext)
  if (!frame) throw new Error("no form frame above")
  return frame
}
