import { cn } from "cn"
import type { ReactNode } from "react"

const bringIntoView = (option: HTMLElement | null) =>
  option?.scrollIntoView({ block: "nearest" })

type Props = {
  id: string
  isActive: boolean
  onPoint: () => void
  onChoose: () => void
  className?: string
  children: ReactNode
}

export function CompletionOption({
  id,
  isActive,
  onPoint,
  onChoose,
  className,
  children,
}: Props) {
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: the field takes the keys
    <div
      ref={isActive ? bringIntoView : undefined}
      id={id}
      role="option"
      tabIndex={-1}
      aria-selected={isActive}
      onMouseMove={onPoint}
      onClick={onChoose}
      className={cn(
        "cursor-pointer rounded-md px-2 py-1 max-md:py-2.5",
        isActive && "bg-secondary font-medium",
        className
      )}
    >
      {children}
    </div>
  )
}
