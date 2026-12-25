import { ChevronDownIcon } from "lucide-react"

import type { Challenge, ChallengeState } from "@/api"
import { MoveActions } from "@/components/move-actions"
import { StateLabel } from "@/components/state-label"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useText } from "@/i18n/language"

type Props = {
  /** Where the focus returns after the question about a note. */
  id: string
  challenge: Challenge
  onRequestMove: (to: ChallengeState) => void
}

/** Shows the state and offers the others. */
export function StateMenu({ id, challenge, onRequestMove }: Props) {
  const text = useText()
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        id={id}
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
        <MoveActions from={challenge.state} onMove={onRequestMove} />
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
