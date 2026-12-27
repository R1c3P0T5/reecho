import { cn } from "cn"
import { type ReactNode, useRef } from "react"

import { FailureMessage } from "@/components/failure-message"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { useText } from "@/i18n/language"
import type { Loaded } from "@/loaded"

type Props<Value> = {
  loaded: Loaded<Value>
  onRetry: () => void
  className?: string
  /** Sizes the loading line like what takes its place. */
  loadingClassName?: string
  children: (value: Value) => ReactNode
}

export function WhenLoaded<Value>({
  loaded,
  onRetry,
  className,
  loadingClassName,
  children,
}: Props<Value>) {
  const text = useText()
  const container = useRef<HTMLDivElement>(null)

  function retry() {
    // The button is about to go.
    container.current?.focus()
    onRetry()
  }

  return (
    <div
      ref={container}
      tabIndex={-1}
      className={cn("outline-none", className)}
    >
      {loaded.state === "loading" && (
        <p
          role="status"
          className={cn(
            "fade-in-0 flex animate-in items-center gap-2 fill-mode-both py-2 text-muted-foreground delay-300",
            loadingClassName
          )}
        >
          <Spinner aria-hidden="true" />
          {text.loading}
        </p>
      )}
      {loaded.state === "failed" && (
        <div className="flex flex-col items-start gap-2">
          <FailureMessage failure={loaded.failure} />
          <Button variant="secondary" onClick={retry}>
            {text.retry}
          </Button>
        </div>
      )}
      {loaded.state === "loaded" && children(loaded.value)}
    </div>
  )
}
