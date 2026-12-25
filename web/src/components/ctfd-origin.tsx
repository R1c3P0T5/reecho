import type { Challenge } from "@/api"
import { useText } from "@/i18n/language"

/** Says that the details of a challenge come from CTFd, and what keeps CTFd from showing all of them. */
export function CTFdOrigin({ challenge }: { challenge: Challenge }) {
  const text = useText().ctfd.origin
  return (
    <span>
      {text.from}
      {challenge.locked && ` · ${text.locked}`}
      {challenge.missing_on_ctfd_since && ` · ${text.missing}`}
    </span>
  )
}
