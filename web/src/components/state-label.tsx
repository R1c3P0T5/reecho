import { cn } from "cn"
import {
  CircleAlertIcon,
  CircleCheckIcon,
  CircleDotIcon,
  CircleIcon,
  CircleSlashIcon,
  FlagIcon,
  type LucideIcon,
  type LucideProps,
} from "lucide-react"

import type { ChallengeState } from "@/api"
import { useText } from "@/i18n/language"

export const stateIcons: Record<ChallengeState, LucideIcon> = {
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

type StateIconProps = LucideProps & { state: ChallengeState }

export function StateIcon({ state, className, ...props }: StateIconProps) {
  const Icon = stateIcons[state]
  return (
    <Icon
      className={cn("size-3.5 shrink-0", stateColor[state], className)}
      aria-hidden="true"
      {...props}
    />
  )
}

export function StateLabel({ state }: { state: ChallengeState }) {
  const text = useText()
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap font-medium",
        stateColor[state]
      )}
    >
      <StateIcon state={state} />
      {text.states[state]}
    </span>
  )
}
