import type { Challenge } from "@/api"
import { challengesNeedingAttention } from "@/attention"
import { ChallengeNeedingAttention } from "@/components/challenge-needing-attention"
import { DashboardSection } from "@/components/dashboard-section"
import { ShowAll } from "@/components/show-all"
import { useNow } from "@/hooks/use-now"
import { useShortened } from "@/hooks/use-shortened"
import { useText } from "@/i18n/language"

export function ChallengesNeedingAttention({
  challenges,
}: {
  challenges: Challenge[]
}) {
  const text = useText()
  const waiting = challengesNeedingAttention(challenges, useNow())
  const { shown, toggle } = useShortened(waiting, 4)

  return (
    <DashboardSection
      title={text.needsAttention}
      detail={waiting.length > 0 && waiting.length}
    >
      {waiting.length > 0 ? (
        // A row without a button keeps its time under the other times.
        <ul className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-x-4 divide-y border-y">
          {shown.map(({ challenge, since }, at) => (
            <ChallengeNeedingAttention
              key={challenge.id}
              challenge={challenge}
              since={since}
              neighbor={(shown[at + 1] ?? shown[at - 1])?.challenge}
            />
          ))}
        </ul>
      ) : (
        <p className="border-y py-2 text-muted-foreground">
          {text.dashboard.noneNeedingAttention}
        </p>
      )}
      {toggle && <ShowAll {...toggle} />}
    </DashboardSection>
  )
}
