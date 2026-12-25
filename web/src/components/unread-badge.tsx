import { cn } from "cn"

const maxShown = 99

/** A count for the eye. The element around it says it in words. */
export function UnreadBadge({
  count,
  className,
}: {
  count: number
  className?: string
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full bg-foreground px-1 font-medium text-[10px] text-background tabular-nums leading-none",
        className
      )}
    >
      {count > maxShown ? `${maxShown}+` : count}
    </span>
  )
}
