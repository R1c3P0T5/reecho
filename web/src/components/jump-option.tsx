import { Autocomplete } from "@base-ui/react/autocomplete"

import type { BoardChallenge } from "@/api"
import { CategoryPill } from "@/components/category-pill"
import { StateLabel } from "@/components/state-label"
import { UntrustedText } from "@/components/untrusted-text"
import { useText } from "@/i18n/language"

type Props = {
  challenge: BoardChallenge
  /** Whether its page is open. */
  isCurrent: boolean
  onChoose: () => void
}

export function JumpOption({ challenge, isCurrent, onChoose }: Props) {
  const text = useText()
  const { name, category, points, state } = challenge
  return (
    <Autocomplete.Item
      value={challenge}
      onClick={onChoose}
      aria-current={isCurrent ? "page" : undefined}
      // On a phone the name has a line of its own.
      className="flex min-h-9 cursor-default flex-wrap items-center gap-x-3 gap-y-1 rounded-md px-3 py-1.5 data-highlighted:bg-secondary"
    >
      <span className="wrap-anywhere line-clamp-2 w-full min-w-0 sm:w-auto sm:flex-1">
        <UntrustedText>{name}</UntrustedText>
        {isCurrent && (
          <span className="ml-2 supporting-text text-muted-foreground">
            {text.jump.current}
          </span>
        )}
      </span>
      <span className="flex w-24 min-w-0 sm:w-28">
        {category && (
          <CategoryPill category={category} className="max-w-40 truncate" />
        )}
      </span>
      <span className="w-10 shrink-0 text-right supporting-text text-muted-foreground tabular-nums">
        {points}
      </span>
      <span className="w-20 shrink-0 supporting-text">
        <StateLabel state={state} />
      </span>
    </Autocomplete.Item>
  )
}
