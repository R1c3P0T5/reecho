import { cn } from "cn"
import { ChevronsRightLeftIcon } from "lucide-react"
import { Children, type ReactNode, useId } from "react"

import type { ChallengeState } from "@/api"
import { StateLabel } from "@/components/state-label"
import { Button } from "@/components/ui/button"
import { collapseButtonId } from "@/hooks/use-column-collapse"
import { useText } from "@/i18n/language"

type Props = {
  state: ChallengeState
  count: number
  /** Whether a phone shows this column. */
  isShown: boolean
  onCollapse: () => void
  /** The cards as list items. */
  children: ReactNode
}

export function BoardColumn({
  state,
  count,
  isShown,
  onCollapse,
  children,
}: Props) {
  const text = useText()
  const headingId = useId()
  return (
    <section
      aria-labelledby={headingId}
      data-drop-state={state}
      className={cn(
        "flex min-w-0 flex-1 flex-col md:min-w-column md:max-w-column-max md:snap-start md:border-l md:px-2 md:first:border-l-0 md:first:pl-0 md:last:pr-0",
        !isShown && "max-md:hidden"
      )}
    >
      <header className="flex h-9 shrink-0 items-center gap-2 px-1 max-md:sr-only">
        <h2 id={headingId}>
          <StateLabel state={state} />
        </h2>
        <span className="text-muted-foreground tabular-nums">{count}</span>
        <Button
          id={collapseButtonId(state)}
          variant="ghost"
          size="icon-sm"
          className="ml-auto text-muted-foreground max-md:hidden"
          aria-label={text.collapseColumn(text.states[state])}
          onClick={onCollapse}
        >
          <ChevronsRightLeftIcon />
        </Button>
      </header>
      {Children.count(children) > 0 ? (
        <ul className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pb-4">
          {children}
        </ul>
      ) : (
        <p className="px-1 py-2 text-muted-foreground">{text.noCards}</p>
      )}
    </section>
  )
}
