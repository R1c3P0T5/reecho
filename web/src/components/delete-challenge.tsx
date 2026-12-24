import { useLocation, useNavigate } from "react-router"

import { deleteChallenge, type FullChallenge } from "@/api"
import { boardAddress } from "@/board-address"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { useText } from "@/i18n/language"

type Props = {
  challenge: FullChallenge
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function DeleteChallenge({ challenge, open, onOpenChange }: Props) {
  const text = useText()
  const location = useLocation()
  const navigate = useNavigate()

  async function confirm() {
    await deleteChallenge(challenge.id)
    navigate(boardAddress(challenge.competition, location), {
      replace: true,
    })
  }

  return (
    <ConfirmDialog
      {...text.deleteChallenge}
      object={challenge.name}
      confirmLabel={text.delete}
      pendingLabel={text.deleting}
      open={open}
      onOpenChange={onOpenChange}
      onConfirm={confirm}
    />
  )
}
