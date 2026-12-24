import { CheckIcon, CopyIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import type { CopyOutcome } from "@/hooks/use-copy"

type Props = {
  label: string
  outcome?: CopyOutcome
  onCopy: () => void
  size?: "icon" | "icon-sm"
  className?: string
}

/** Stands beside the text that it copies. */
export function CopyButton({
  label,
  outcome,
  onCopy,
  size = "icon",
  className,
}: Props) {
  return (
    <Button
      variant="ghost"
      size={size}
      aria-label={label}
      onClick={onCopy}
      className={className}
    >
      {outcome === "copied" ? <CheckIcon /> : <CopyIcon />}
    </Button>
  )
}
