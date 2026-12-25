import { FlagIcon } from "lucide-react"

import type { BoardChallenge } from "@/api"
import { TimeSince } from "@/components/time-since"
import { useText } from "@/i18n/language"

/** How many flags of a challenge wait for a check, and since when. */
export function UnsubmittedFlags({ flags }: Pick<BoardChallenge, "flags">) {
  const text = useText()
  const { unsubmitted, oldest_unsubmitted } = flags
  if (!oldest_unsubmitted) return null
  return (
    <p className="flex items-center gap-1.5 text-review">
      <FlagIcon className="size-3 shrink-0" aria-hidden="true" />
      <TimeSince
        time={oldest_unsubmitted.at}
        phrase={(age) => text.flagsToCheck(unsubmitted, age)}
      />
    </p>
  )
}
