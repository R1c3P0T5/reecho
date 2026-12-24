import type { ReactNode, Ref } from "react"

import type { Claim } from "@/api"
import { TimeLeft } from "@/components/time-left"
import { UntrustedText } from "@/components/untrusted-text"

type Props = {
  ref?: Ref<HTMLDivElement>
  /** Names who works. */
  label: ReactNode
  claim: Claim
}

/** Says for how long someone works on a challenge, and on what. */
export function ClaimItem({ ref, label, claim }: Props) {
  return (
    <div ref={ref} tabIndex={-1} className="outline-none">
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
