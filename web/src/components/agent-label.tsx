import { BotIcon } from "lucide-react"

import { UntrustedText } from "@/components/untrusted-text"

/** The name of an agent on a branch of the line that starts at its owner. */
export function AgentLabel({ name }: { name: string }) {
  return (
    <>
      <span className="absolute inset-y-0 left-(--branch-left) border-input border-l group-last/agent:hidden" />
      <span className="absolute top-0 left-(--branch-left) h-4 w-2 rounded-bl-sm border-input border-b border-l" />
      <p className="flex min-w-0 gap-1.5">
        <BotIcon
          className="mt-1.25 size-3.5 shrink-0 text-muted-foreground"
          aria-hidden="true"
        />
        <span className="wrap-anywhere line-clamp-2">
          <UntrustedText>{name}</UntrustedText>
        </span>
      </p>
    </>
  )
}
