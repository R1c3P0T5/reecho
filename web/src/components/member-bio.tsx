import { cn } from "cn"

import { UntrustedText } from "@/components/untrusted-text"

type Props = { bio: string; className?: string }

/** What a member says about themselves in one line. */
export function MemberBio({ bio, className }: Props) {
  if (!bio) return null
  return (
    <p className={cn("wrap-anywhere text-pretty", className)}>
      <UntrustedText>{bio}</UntrustedText>
    </p>
  )
}
