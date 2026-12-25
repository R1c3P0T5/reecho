import { cn } from "cn"
import type { LinkProps } from "react-router"

import type { Challenge } from "@/api"
import { NameLink } from "@/components/name-link"
import { UntrustedText } from "@/components/untrusted-text"

type Props = Omit<LinkProps, "to" | "children"> & {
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
    <NameLink
      to={{ pathname: `/challenges/${challenge.id}`, hash: section }}
      className={cn("wrap-anywhere min-w-0 font-medium", className)}
      {...props}
    >
      <UntrustedText>{challenge.name}</UntrustedText>
    </NameLink>
  )
}
