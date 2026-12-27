import { MemberDirectory } from "@/components/member-directory"
import { SharedMemberCard } from "@/components/shared-member-card"
import { TeamEventSentence } from "@/components/team-event-sentence"
import { useNewerTeamEvents } from "@/hooks/use-newer-team-events"
import { useNow } from "@/hooks/use-now"
import { formatMoment } from "@/i18n/format-date-time"
import { useLanguage, useText } from "@/i18n/language"
import type { LoadedTeamActivity } from "@/team-activity"

const shown = 5

type Props = { teamId: string; activity: LoadedTeamActivity }

export function RecentEvents({ teamId, activity }: Props) {
  const text = useText()
  const { language } = useLanguage()
  const now = useNow()
  const newer = useNewerTeamEvents(teamId, activity)
  const events = [...newer, ...activity.newest.events].slice(0, shown)
  if (events.length === 0) {
    return <p className="py-2 text-muted-foreground">{text.noEvents}</p>
  }
  return (
    <MemberDirectory team={activity.names.team}>
      <SharedMemberCard>
        <ul className="divide-y border-b">
          {events.map((event) => (
            <li key={event.seq} className="py-2">
              <p className="wrap-anywhere">
                <TeamEventSentence event={event} names={activity.names} />
              </p>
              <time
                dateTime={event.at}
                className="text-muted-foreground tabular-nums"
              >
                {formatMoment(event.at, now, language)}
              </time>
            </li>
          ))}
        </ul>
      </SharedMemberCard>
    </MemberDirectory>
  )
}
