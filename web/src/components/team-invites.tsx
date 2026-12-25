import { getInvites } from "@/api"
import { InviteItem } from "@/components/invite-item"
import { NewInvite } from "@/components/new-invite"
import { SettingsSection } from "@/components/settings-section"
import { WhenLoaded } from "@/components/when-loaded"
import { invitesHeadingId } from "@/hooks/use-item-to-focus"
import { useLoaded } from "@/hooks/use-loaded"
import { useTeamEvents } from "@/hooks/use-team-events"
import { useText } from "@/i18n/language"

const inviteEvents = [
  "invite_added",
  "invite_deleted",
  // Joining uses up an invite.
  "member_changed",
] as const

export function TeamInvites({ teamId }: { teamId: string }) {
  const text = useText()
  const { loaded, reload, refresh, retry } = useLoaded(getInvites, teamId)
  useTeamEvents(teamId, inviteEvents, refresh)

  return (
    <SettingsSection
      title={text.invites}
      headingId={invitesHeadingId}
      action={<NewInvite teamId={teamId} onCreated={reload} />}
    >
      <WhenLoaded loaded={loaded} onRetry={retry}>
        {(invites) =>
          invites.length > 0 ? (
            <ul className="divide-y border-y">
              {invites.map((invite) => (
                <InviteItem
                  key={invite.id}
                  invite={invite}
                  onDeleted={reload}
                />
              ))}
            </ul>
          ) : (
            <p className="text-muted-foreground">{text.noInvites}</p>
          )
        }
      </WhenLoaded>
    </SettingsSection>
  )
}
