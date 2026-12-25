import { useLocation, useNavigate } from "react-router"

import type { FullChallenge } from "@/api"
import { boardAddress } from "@/board-address"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { useCompetition } from "@/hooks/use-competition"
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
  const { competition, board } = useCompetition()

  async function confirm() {
    await board.remove(challenge.id)
    await navigate(boardAddress(competition, location), {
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
