import { UserIcon } from "lucide-react"

import { UntrustedText } from "@/components/untrusted-text"

export function MemberLabel({ name }: { name: string }) {
  return (
    <p className="flex min-w-0 gap-1.5">
      <UserIcon
        className="mt-1.25 size-3.5 shrink-0 text-muted-foreground"
        aria-hidden="true"
      />
      <span className="wrap-anywhere line-clamp-2">
        <UntrustedText>{name}</UntrustedText>
      </span>
    </p>
  )
}
