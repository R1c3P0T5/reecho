import { cn } from "cn"
import { ChevronRightIcon, SquareTerminalIcon } from "lucide-react"

import { useText } from "@/i18n/language"
import { visibleText } from "@/visible-text"

type Props = {
  ownerName: string
  count: number
  isExpanded: boolean
  onToggle: () => void
}

/** Covers the label of the owner, so that a finger hits it. */
export function ClientsToggle({
  ownerName,
  count,
  isExpanded,
  onToggle,
}: Props) {
  const text = useText().timeRows
  return (
    <>
      {!isExpanded && (
        <span
          aria-hidden="true"
          className="flex shrink-0 items-center gap-1 self-start text-muted-foreground text-xs tabular-nums leading-6"
        >
          <SquareTerminalIcon className="size-3.5" />
          {count}
        </span>
      )}
      <button
        type="button"
        data-clients-toggle
        aria-expanded={isExpanded}
        aria-label={text.clientsOf(visibleText(ownerName), count)}
        onClick={onToggle}
        className="absolute inset-0 rounded-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
      >
        <ChevronRightIcon
          className={cn(
            "absolute top-2 max-md:top-3 left-0.5 size-4 transition-transform duration-100 motion-reduce:transition-none",
            isExpanded && "rotate-90"
          )}
          aria-hidden="true"
        />
      </button>
    </>
  )
}
