import { useMemo } from "react"

import type { Challenge } from "@/api"
import { ChangedChallenge } from "@/components/changed-challenge"
import { DashboardSection } from "@/components/dashboard-section"
import { ShowAll } from "@/components/show-all"
import { TimeSince } from "@/components/time-since"
import { WhenLoaded } from "@/components/when-loaded"
import { useLastVisit } from "@/hooks/use-last-visit"
import { useLoaded } from "@/hooks/use-loaded"
import { useNow } from "@/hooks/use-now"
import { useShortened } from "@/hooks/use-shortened"
import { formatMoment } from "@/i18n/format-date-time"
import { useLanguage, useText } from "@/i18n/language"
import { loadChangesSince } from "@/last-visit"

type Props = {
  competitionId: string
  challenges: Challenge[]
}

/** What happened to the challenges between the last visit and this one. */
export function RecentChanges({ competitionId, challenges }: Props) {
  const text = useText()
  const since = useLastVisit()
  if (since === null) {
    return (
      <DashboardSection title={text.dashboard.changes}>
        <p className="border-y py-2 text-muted-foreground">
          {text.dashboard.noEarlierVisit}
        </p>
      </DashboardSection>
    )
  }
  return (
    <ChangesSince
      competitionId={competitionId}
      challenges={challenges}
      since={since}
    />
  )
}

type ChangesSinceProps = Props & { since: number }

/** Stays as it was at the start of the visit. */
function ChangesSince({ competitionId, challenges, since }: ChangesSinceProps) {
  const text = useText()
  const { language } = useLanguage()
  const now = useNow()
  const request = useMemo(
    () => ({ competitionId, since }),
    [competitionId, since]
  )
  const { loaded, retry } = useLoaded(loadChangesSince, request)
  const { at, changes } =
    loaded.state === "loaded"
      ? { at: loaded.value.since.at, changes: loaded.value.challenges }
      : { at: null, changes: [] }
  const changed = changes.flatMap((change) => {
    const challenge = challenges.find(({ id }) => id === change.id)
    return challenge ? [{ challenge, change }] : []
  })
  const { shown, toggle } = useShortened(changed, 4)

  return (
    <DashboardSection
      title={text.dashboard.changes}
      detail={changed.length > 0 && changed.length}
      controls={
        at && (
          <p className="supporting-text text-muted-foreground">
            <TimeSince
              time={at}
              phrase={(age) =>
                [formatMoment(at, now, language), text.dashboard.ago(age)].join(
                  text.listSeparator
                )
              }
            />
          </p>
        )
      }
    >
      <WhenLoaded loaded={loaded} onRetry={retry}>
        {() =>
          changed.length > 0 ? (
            <ul className="divide-y border-y">
              {shown.map((each) => (
                <ChangedChallenge key={each.change.id} {...each} />
              ))}
            </ul>
          ) : (
            <p className="border-y py-2 text-muted-foreground">
              {text.dashboard.noChanges}
            </p>
          )
        }
      </WhenLoaded>
      {toggle && <ShowAll {...toggle} />}
    </DashboardSection>
  )
}
