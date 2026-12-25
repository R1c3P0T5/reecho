/** What can keep the user on a page. */
export type LeaveCheck = {
  /** What is lost by leaving: what is typed, or files on their way. */
  subject: "input" | "upload"
  /** Whether it is lost now. `staysOnPath` tells that only the search, hash or state of the address changes. */
  isHeld: (staysOnPath: boolean) => boolean
  /** Set where a reload or a closed tab has to ask here. */
  holdsTab?: boolean
  /** What else happens when the user leaves all the same. */
  onLeave?: () => void
}

const checks = new Set<LeaveCheck>()

export function addLeaveCheck(check: LeaveCheck) {
  checks.add(check)
  return () => {
    checks.delete(check)
  }
}

export const heldChecks = (staysOnPath: boolean) =>
  [...checks].filter((check) => check.isHeld(staysOnPath))

export const holdsTab = () =>
  [...checks].some((check) => check.holdsTab && check.isHeld(false))
