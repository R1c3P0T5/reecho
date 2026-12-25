import { SquareTerminalIcon } from "lucide-react"

import { ActorLabel } from "@/components/actor-label"

/** The name of a client on a branch of the line that starts at its owner. */
export function ClientLabel({ name }: { name: string }) {
  return (
    <>
      <span className="absolute inset-y-0 left-(--branch-left) border-input border-l group-last/client:hidden" />
      <span className="absolute top-0 left-(--branch-left) h-4 w-2 rounded-bl-sm border-input border-b border-l" />
      <ActorLabel Icon={SquareTerminalIcon} name={name} />
    </>
  )
}
