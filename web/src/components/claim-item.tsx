import type { ReactNode } from "react"

import type { Claim } from "@/api"
import { TimeLeft } from "@/components/time-left"
import { UntrustedText } from "@/components/untrusted-text"

type Props = {
  /** Names who works. */
  label: ReactNode
  claim: Claim
}

/** Says for how long someone works on a challenge, and on what. */
export function ClaimItem({ label, claim }: Props) {
  return (
    <div>
      <div className="flex justify-between gap-2 text-foreground">
        {label}
        <TimeLeft claim={claim} />
      </div>
      {claim.note && (
        <p className="wrap-anywhere text-pretty pl-5 leading-5">
          <UntrustedText>{claim.note}</UntrustedText>
        </p>
      )}
    </div>
  )
}
