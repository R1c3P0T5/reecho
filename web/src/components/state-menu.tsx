import { ChevronDownIcon } from "lucide-react"
import { useState } from "react"
import type { Challenge, ChallengeState } from "@/api"
import { MoveActions } from "@/components/move-actions"
import { StateLabel } from "@/components/state-label"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useFrozenValue } from "@/hooks/use-frozen-value"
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
  const [open, setOpen] = useState(false)
  // The items must not shift under the pointer when a claim runs out.
  const from = useFrozenValue(challenge.state, open)
  return (
    <DropdownMenu modal={false} onOpenChange={setOpen}>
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
        <MoveActions from={from} onMove={onRequestMove} />
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
