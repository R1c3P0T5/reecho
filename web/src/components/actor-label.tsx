import type { LucideIcon } from "lucide-react"

import { UntrustedText } from "@/components/untrusted-text"

type Props = { Icon: LucideIcon; name: string }

export function ActorLabel({ Icon, name }: Props) {
  return (
    <span className="flex min-w-0 gap-1.5">
      <Icon
        className="h-lh w-3.5 shrink-0 text-muted-foreground"
        aria-hidden="true"
      />
      <span className="wrap-anywhere line-clamp-2">
        <UntrustedText>{name}</UntrustedText>
      </span>
    </span>
  )
}
