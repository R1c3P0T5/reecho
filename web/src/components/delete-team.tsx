import { Trash2Icon } from "lucide-react"
import { useState } from "react"

import { deleteTeam, getCompetitions, getTeam, type Membership } from "@/api"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { FailureMessage } from "@/components/failure-message"
import { PendingButton } from "@/components/pending-button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useSubmit } from "@/hooks/use-submit"
import { useText } from "@/i18n/language"

type Props = { team: Membership; onDeleted: () => Promise<void> }

export function DeleteTeam({ team, onDeleted }: Props) {
  const text = useText().deleteTeam
  const [open, setOpen] = useState(false)
  const [counts, setCounts] = useState({ competitions: 0, members: 0 })
  const [typedName, setTypedName] = useState("")

  const {
    submit: ask,
    failure,
    pending,
  } = useSubmit<void>(async () => {
    const [{ members }, competitions] = await Promise.all([
      getTeam(team.id),
      getCompetitions(team.id),
    ])
    setCounts({ competitions: competitions.length, members: members.length })
    setTypedName("")
    setOpen(true)
  })

  async function confirm() {
    await deleteTeam(team.id)
    await onDeleted()
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <PendingButton
        variant="destructive"
        size="default"
        icon={Trash2Icon}
        label={text.action}
        pendingLabel={text.action}
        pending={pending}
        onClick={() => ask()}
      />
      {failure && !pending && <FailureMessage failure={failure} />}
      <ConfirmDialog
        title={text.title}
        object={team.name}
        consequence={text.consequence(counts.competitions, counts.members)}
        confirmLabel={text.action}
        pendingLabel={text.pending}
        confirmDisabled={typedName.trim() !== team.name}
        open={open}
        onOpenChange={setOpen}
        onConfirm={confirm}
      >
        <Label className="flex flex-col items-start gap-2">
          {text.typeName}
          <Input
            value={typedName}
            autoComplete="off"
            onChange={(event) => setTypedName(event.target.value)}
          />
        </Label>
      </ConfirmDialog>
    </div>
  )
}
