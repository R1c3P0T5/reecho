import type { Claim } from "@/api"
import { ClaimActor } from "@/components/claim-actor"
import { UntrustedText } from "@/components/untrusted-text"

/** Says who works on a challenge, for how long and on what. */
export function ClaimItem({ claim }: { claim: Claim }) {
  return (
    <li>
      <ClaimActor claim={claim} />
      {claim.note && (
        <p className="wrap-anywhere text-pretty pl-4.5">
          <UntrustedText>{claim.note}</UntrustedText>
        </p>
      )}
    </li>
  )
}
