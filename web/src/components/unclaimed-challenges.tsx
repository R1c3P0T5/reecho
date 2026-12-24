import type { Challenge } from "@/api"
import { DashboardSection } from "@/components/dashboard-section"
import { ShowAll } from "@/components/show-all"
import { UnclaimedChallenge } from "@/components/unclaimed-challenge"
import { useNow } from "@/hooks/use-now"
import { useShortened } from "@/hooks/use-shortened"
import { useText } from "@/i18n/language"
import { unclaimedChallenges } from "@/unclaimed"

export function UnclaimedChallenges({
  challenges,
}: {
  challenges: Challenge[]
}) {
  const text = useText()
  const unclaimed = unclaimedChallenges(challenges, useNow())
  const { shown, toggle } = useShortened(unclaimed, 4)

  return (
    <DashboardSection
      title={text.unclaimed}
      detail={unclaimed.length > 0 && unclaimed.length}
    >
      {unclaimed.length > 0 ? (
        <ul className="divide-y border-y">
          {shown.map(({ challenge, since }, at) => (
            <UnclaimedChallenge
              key={challenge.id}
              challenge={challenge}
              since={since}
              neighbor={(shown[at + 1] ?? shown[at - 1])?.challenge}
            />
          ))}
        </ul>
      ) : (
        <p className="border-y py-2 text-muted-foreground">
          {text.dashboard.noUnclaimed}
        </p>
      )}
      {toggle && <ShowAll {...toggle} />}
    </DashboardSection>
  )
}
