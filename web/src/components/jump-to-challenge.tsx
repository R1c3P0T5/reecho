import { useRef } from "react"
import { useLocation, useNavigate } from "react-router"

import type { BoardChallenge } from "@/api"
import { JumpList } from "@/components/jump-list"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { useJumpShortcut } from "@/hooks/use-jump-shortcut"
import { useText } from "@/i18n/language"

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  challenges: BoardChallenge[]
  userId: string
}

/** Opens any challenge of the competition from any of its pages. */
export function JumpToChallenge({
  open,
  onOpenChange,
  challenges,
  userId,
}: Props) {
  const text = useText()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const input = useRef<HTMLInputElement>(null)
  useJumpShortcut(open, onOpenChange)

  function go(challengeId: string) {
    onOpenChange(false)
    const path = `/challenges/${challengeId}`
    // Its own page stays, with what is typed there.
    if (pathname !== path) navigate(path)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        initialFocus={input}
        className="top-4 translate-y-0 grid-cols-1 gap-0 p-0 sm:top-24 sm:max-w-xl"
      >
        <DialogTitle className="sr-only">{text.jump.title}</DialogTitle>
        <JumpList
          ref={input}
          challenges={challenges}
          userId={userId}
          onChoose={go}
        />
      </DialogContent>
    </Dialog>
  )
}
