import { ChevronDownIcon } from "lucide-react"
import { useRef } from "react"

import type { Challenge, ChallengeState } from "@/api"
import { MoveActions } from "@/components/move-actions"
import { MoveDialogs } from "@/components/move-dialogs"
import { StateLabel } from "@/components/state-label"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useMoves } from "@/hooks/use-moves"
import { useText } from "@/i18n/language"

type Props = {
  challenge: Challenge
  onMove: (
    challenge: Challenge,
    to: ChallengeState,
    note?: string
  ) => Promise<void>
}

/** Shows the state and changes it. */
export function StateMenu({ challenge, onMove }: Props) {
  const text = useText()
  const trigger = useRef<HTMLButtonElement>(null)
  const { requestMove, ...moves } = useMoves([challenge], onMove)

  return (
    <>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger
          ref={trigger}
          render={
            <Button
              variant="outline"
              className="border-input"
              aria-label={text.stateIs(text.states[challenge.state])}
            />
          }
        >
          <StateLabel state={challenge.state} />
          <ChevronDownIcon className="text-muted-foreground" />
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-40">
          <MoveActions
            from={challenge.state}
            onMove={(to) => requestMove(challenge, to)}
          />
        </DropdownMenuContent>
      </DropdownMenu>
      <MoveDialogs moves={moves} elementToFocus={() => trigger.current} />
    </>
  )
}
