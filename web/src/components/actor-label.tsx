import type { ReactNode } from "react"

import { UntrustedText } from "@/components/untrusted-text"

type Props = { avatar?: ReactNode; name: string }

export function ActorLabel({ avatar, name }: Props) {
  return (
    <span className="flex min-w-0 gap-1.5">
      {avatar && (
        <span className="flex h-lh shrink-0 items-center">{avatar}</span>
      )}
      <span className="wrap-anywhere line-clamp-2">
        <UntrustedText>{name}</UntrustedText>
      </span>
    </span>
  )
}
