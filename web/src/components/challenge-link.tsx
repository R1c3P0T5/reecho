import { cn } from "cn"
import type { ComponentProps } from "react"
import { Link } from "react-router"

import type { Challenge } from "@/api"
import { UntrustedText } from "@/components/untrusted-text"

type Props = Omit<ComponentProps<typeof Link>, "to" | "children"> & {
  challenge: Challenge
  /** The ID of the heading that it leads to. */
  section?: string
}

export function ChallengeLink({
  challenge,
  section,
  className,
  ...props
}: Props) {
  return (
    <Link
      to={{ pathname: `/challenges/${challenge.id}`, hash: section }}
      className={cn(
        "wrap-anywhere min-w-0 rounded-sm font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring",
        className
      )}
      {...props}
    >
      <UntrustedText>{challenge.name}</UntrustedText>
    </Link>
  )
}
