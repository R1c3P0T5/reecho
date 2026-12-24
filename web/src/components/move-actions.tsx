import { type ChallengeState, challengeStates } from "@/api"
import { StateLabel } from "@/components/state-label"
import {
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu"
import { useText } from "@/i18n/language"

type Props = { from: ChallengeState; onMove: (to: ChallengeState) => void }

/** The menu items that move a challenge. */
export function MoveActions({ from, onMove }: Props) {
  const text = useText()
  return (
    <DropdownMenuGroup>
      <DropdownMenuLabel>{text.moveTo}</DropdownMenuLabel>
      {challengeStates
        .filter((state) => state !== from)
        .map((state) => (
          <DropdownMenuItem key={state} onClick={() => onMove(state)}>
            <StateLabel state={state} />
          </DropdownMenuItem>
        ))}
    </DropdownMenuGroup>
  )
}
