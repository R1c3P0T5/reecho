import { getInvites } from "@/api"
import { InviteItem } from "@/components/invite-item"
import { NewInvite } from "@/components/new-invite"
import { WhenLoaded } from "@/components/when-loaded"
import { invitesHeadingId } from "@/hooks/use-item-to-focus"
import { useLoaded } from "@/hooks/use-loaded"
import { useText } from "@/i18n/language"

export function TeamInvites({ teamId }: { teamId: number }) {
  const text = useText()
  const { loaded, reload, retry } = useLoaded(getInvites, teamId)

  return (
    <section
      aria-labelledby={invitesHeadingId}
      className="flex max-w-160 flex-col gap-2"
    >
      <div className="flex items-center justify-between gap-4">
        <h2
          id={invitesHeadingId}
          tabIndex={-1}
          className="font-medium outline-none"
        >
          {text.invites}
        </h2>
        <NewInvite teamId={teamId} onCreated={reload} />
      </div>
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
    </section>
  )
}
