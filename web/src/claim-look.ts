import type { LucideIcon } from "lucide-react"

import type { ChallengeState } from "@/api"
import { stateColor, stateIcons } from "@/components/state-label"

/** How the block of a claim is painted. */
export type ClaimLook = {
  /** Where the block is wide enough for one. */
  icon?: { Icon: LucideIcon; className?: string }
  /** A text color, of which the fills can be shades. */
  color?: string
  /** The fill of work that ended. */
  ended: string
  /** The fill of work that runs, up to now. */
  elapsed: string
  /** The fill of work that runs, from now on. */
  rest: string
}

/** Past work is grey. Work that runs has the color of the state. */
export function stateLook(
  state: ChallengeState,
  isRunning: boolean
): ClaimLook {
  return {
    icon: isRunning
      ? { Icon: stateIcons[state], className: stateColor[state] }
      : undefined,
    color: isRunning ? stateColor[state] : undefined,
    ended: "bg-secondary",
    elapsed: "bg-current/30",
    rest: "bg-current/14",
  }
}
