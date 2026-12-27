import { EventLog } from "@/components/event-log"
import { MemberDirectory } from "@/components/member-directory"
import { SharedMemberCard } from "@/components/shared-member-card"
import { TeamEventItem } from "@/components/team-event-item"
import { useNewerTeamEvents } from "@/hooks/use-newer-team-events"
import type { LoadedTeamActivity } from "@/team-activity"

type Props = { teamId: string; activity: LoadedTeamActivity }

export function TeamEventLog({ teamId, activity }: Props) {
  const newer = useNewerTeamEvents(teamId, activity)
  return (
    <MemberDirectory team={activity.names.team}>
      <SharedMemberCard>
        <EventLog
          newest={activity.newest}
          newer={newer}
          idOf={({ seq }) => seq}
        >
          {(event) => (
            <TeamEventItem
              key={event.seq}
              event={event}
              names={activity.names}
            />
          )}
        </EventLog>
      </SharedMemberCard>
    </MemberDirectory>
  )
}
