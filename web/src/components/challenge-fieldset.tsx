import { cn } from "cn"
import { createContext, type ReactNode, useContext } from "react"

/** Whether someone deleted the challenge that the page still shows. */
export const DeletedChallenge = createContext(false)

type Props = { className?: string; children: ReactNode }

/** Holds controls that change a challenge, and disables them once it is deleted. */
export function ChallengeFieldset({ className, children }: Props) {
  return (
    <fieldset
      disabled={useContext(DeletedChallenge)}
      className={cn("min-w-0", className)}
    >
      {children}
    </fieldset>
  )
}
