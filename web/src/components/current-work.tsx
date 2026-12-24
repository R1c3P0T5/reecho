import type { Challenge } from "@/api"
import { activeClaims } from "@/claims"
import { TitledSection } from "@/components/titled-section"
import { WorkingMembers } from "@/components/working-members"
import { useNow } from "@/hooks/use-now"
import { useText } from "@/i18n/language"

/** Who works on a challenge now, or that nobody does although it is under way. */
export function CurrentWork({ challenge }: { challenge: Challenge }) {
  const text = useText()
  const claims = activeClaims(challenge.claims, useNow())
  const isUnderWay = challenge.state === "doing" || challenge.state === "stuck"
  if (claims.length === 0 && !isUnderWay) return null
  return (
    <TitledSection title={text.workingNow}>
      {claims.length > 0 ? (
        <WorkingMembers claims={claims} />
      ) : (
        <p className="pt-2 text-muted-foreground">{text.unclaimed}</p>
      )}
    </TitledSection>
  )
}
