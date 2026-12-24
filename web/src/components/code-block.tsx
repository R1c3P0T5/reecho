import { CheckIcon, CopyIcon } from "lucide-react"
import { useRef, useState } from "react"

import { Button } from "@/components/ui/button"
import { useText } from "@/i18n/language"
import { visibleLines } from "@/visible-text"

export function CodeBlock({ code }: { code: string }) {
  const text = useText().markdown
  const codeElement = useRef<HTMLElement>(null)
  const [outcome, setOutcome] = useState<"copied" | "copyFailed">()

  async function copy() {
    try {
      // Browsers offer the clipboard only over HTTPS and on localhost.
      await navigator.clipboard.writeText(code)
      setOutcome("copied")
    } catch {
      if (codeElement.current) {
        getSelection()?.selectAllChildren(codeElement.current)
      }
      setOutcome("copyFailed")
    }
  }

  return (
    <div>
      <div className="contain-inline-size flex items-start rounded-md border bg-muted/50">
        <pre
          // biome-ignore lint/a11y/noNoninteractiveTabindex: the keyboard scrolls it
          tabIndex={0}
          className="max-h-96 min-w-0 flex-1 overflow-auto rounded-md px-3 py-2 font-mono text-[0.8125rem] leading-5 outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <code ref={codeElement}>{visibleLines(code)}</code>
        </pre>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={text.copyCode}
          onClick={copy}
          className="m-1"
        >
          {outcome === "copied" ? <CheckIcon /> : <CopyIcon />}
        </Button>
      </div>
      <p
        role="status"
        className={
          outcome === "copyFailed" ? "mt-1 text-muted-foreground" : "sr-only"
        }
      >
        {outcome && text[outcome]}
      </p>
    </div>
  )
}
