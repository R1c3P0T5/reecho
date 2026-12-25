import { cn } from "cn"

import { avatarClass } from "@/avatar"
import { initialOf } from "@/initial"

type Props = { userId: string; name: string; className?: string }

/** A circle with the initial of a member. The name stands beside it, so screen readers skip it. */
export function MemberAvatar({ userId, name, className }: Props) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        avatarClass(userId),
        "rounded-full font-medium text-[10px] leading-none",
        className
      )}
    >
      {initialOf(name)}
    </span>
  )
}
