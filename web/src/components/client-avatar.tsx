import { cn } from "cn"
import { TerminalIcon } from "lucide-react"

import { avatarClass } from "@/avatar"

type Props = { ownerId: string; className?: string }

/** A square in the color of the owner, which tells a client from a person. */
export function ClientAvatar({ ownerId, className }: Props) {
  return (
    <span
      aria-hidden="true"
      className={cn(avatarClass(ownerId), "rounded-sm", className)}
    >
      <TerminalIcon className="size-3" />
    </span>
  )
}
