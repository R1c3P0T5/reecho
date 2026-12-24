import type { CopyOutcome } from "@/hooks/use-copy"
import { useText } from "@/i18n/language"

type Props = {
  outcome?: CopyOutcome
  /** Tells how to copy the text, which is selected. */
  whenFailed: string
}

/** The button shows a success by itself, so only a failure is visible. */
export function CopyStatus({ outcome, whenFailed }: Props) {
  const { copied } = useText().markdown
  return (
    <p
      role="status"
      className={
        outcome === "copyFailed" ? "mt-1 text-muted-foreground" : "sr-only"
      }
    >
      {outcome && { copied, copyFailed: whenFailed }[outcome]}
    </p>
  )
}
