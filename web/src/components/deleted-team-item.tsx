import { Undo2Icon } from "lucide-react"
import { type DeletedTeam, isGone, restoreTeam, type Team } from "@/api"
import { DateTime } from "@/components/date-time"
import { FailureMessage } from "@/components/failure-message"
import { NamedSentence } from "@/components/named-sentence"
import { PendingButton } from "@/components/pending-button"
import { UntrustedText } from "@/components/untrusted-text"
import { useSubmit } from "@/hooks/use-submit"
import { useText } from "@/i18n/language"

type Props = {
  team: DeletedTeam
  onRestored: (restored: Team, former: DeletedTeam) => Promise<void>
  onGone: (team: DeletedTeam) => Promise<void>
}

export function DeletedTeamItem({ team, onRestored, onGone }: Props) {
  const text = useText().deletedTeams
  const { submit, failure, pending } = useSubmit<void>(async () => {
    let restored: Team
    try {
      restored = await restoreTeam(team.id)
    } catch (error) {
      if (!isGone(error)) throw error
      return onGone(team)
    }
    await onRestored(restored, team)
  })
  return (
    <li className="flex flex-col gap-2 py-3">
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="wrap-anywhere font-medium">
            <UntrustedText>{team.name}</UntrustedText>
          </p>
          <p className="text-pretty text-muted-foreground">
            <NamedSentence
              sentence={text.deletedBy}
              names={{ actor: team.deleted_by.name }}
            />{" "}
            <DateTime>{team.deleted_at}</DateTime>
          </p>
          <p className="text-pretty text-muted-foreground">
            {text.purgedAt} <DateTime>{team.purged_at}</DateTime>
          </p>
        </div>
        <PendingButton
          variant="outline"
          className="border-input"
          size="default"
          icon={Undo2Icon}
          label={text.restore}
          pendingLabel={text.restoring}
          pending={pending}
          onClick={() => submit()}
        />
      </div>
      {failure && !pending && <FailureMessage failure={failure} />}
    </li>
  )
}
