import { type Challenge, type ChallengeState, challengeStates } from "@/api"
import { ActionsMenu } from "@/components/actions-menu"
import { StateLabel } from "@/components/state-label"
import {
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu"
import { useText } from "@/i18n/language"

type Props = { challenge: Challenge; onMove: (to: ChallengeState) => void }

export function MoveMenu({ challenge, onMove }: Props) {
  const text = useText()
  return (
    <ActionsMenu itemName={challenge.name}>
      <DropdownMenuGroup>
        <DropdownMenuLabel>{text.moveTo}</DropdownMenuLabel>
        {challengeStates
          .filter((state) => state !== challenge.state)
          .map((state) => (
            <DropdownMenuItem key={state} onClick={() => onMove(state)}>
              <StateLabel state={state} />
            </DropdownMenuItem>
          ))}
      </DropdownMenuGroup>
    </ActionsMenu>
  )
}
