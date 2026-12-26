import type { Ref } from "react"

import type { Claim } from "@/api"
import { Byline } from "@/components/byline"
import { LinkedNote } from "@/components/linked-note"
import { useText } from "@/i18n/language"

type Props = {
  ref: Ref<HTMLParagraphElement>
  /** One that has ended with a result. */
  claim: Claim
}

/** Hands what came of the last work over to whoever goes on. */
export function LatestResult({ ref, claim }: Props) {
  const text = useText()
  return (
    <div className="pt-3">
      <h3 className="supporting-text text-muted-foreground leading-5">
        {text.latestResult}
      </h3>
      <p
        ref={ref}
        tabIndex={-1}
        className="wrap-anywhere text-pretty outline-none"
      >
        <LinkedNote>{claim.result}</LinkedNote>
      </p>
      <Byline
        actor={claim.actor}
        at={claim.ended_at ?? claim.expires_at}
        hasMemberCard
      />
    </div>
  )
}
