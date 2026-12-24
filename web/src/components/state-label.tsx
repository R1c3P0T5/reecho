import { cn } from "cn"
import {
  CircleAlertIcon,
  CircleCheckIcon,
  CircleDotIcon,
  CircleIcon,
  CircleSlashIcon,
  FlagIcon,
  type LucideIcon,
} from "lucide-react"

import type { ChallengeState } from "@/api"
import { useText } from "@/i18n/language"

const icons: Record<ChallengeState, LucideIcon> = {
  open: CircleIcon,
  doing: CircleDotIcon,
  stuck: CircleAlertIcon,
  review: FlagIcon,
  solved: CircleCheckIcon,
  closed: CircleSlashIcon,
}

export const stateColor: Record<ChallengeState, string> = {
  open: "text-open",
  doing: "text-doing",
  stuck: "text-stuck",
  review: "text-review",
  solved: "text-solved",
  closed: "text-closed",
}

export function StateLabel({ state }: { state: ChallengeState }) {
  const text = useText()
  const Icon = icons[state]
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap font-medium",
        stateColor[state]
      )}
    >
      <Icon className="size-3.5 shrink-0" aria-hidden="true" />
      {text.states[state]}
    </span>
  )
}
