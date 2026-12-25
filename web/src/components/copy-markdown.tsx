import { CheckIcon, CopyIcon } from "lucide-react"
import { useCallback, useRef } from "react"

import { CopyStatus } from "@/components/copy-status"
import { Button } from "@/components/ui/button"
import { useCopy } from "@/hooks/use-copy"
import { useText } from "@/i18n/language"

const select = (element: HTMLElement) =>
  getSelection()?.selectAllChildren(element)

export function CopyMarkdown({ markdown }: { markdown: string }) {
  const text = useText().writeup
  const source = useRef<HTMLPreElement | null>(null)
  const { copy, outcome } = useCopy(markdown, () => {
    if (source.current) select(source.current)
  })
  // The first failure brings the element, which is then selected as it appears.
  const show = useCallback((element: HTMLPreElement | null) => {
    source.current = element
    if (element) select(element)
  }, [])
  return (
    <div className="flex min-w-0 flex-col items-start">
      <Button
        variant="ghost"
        size="lg"
        className="max-md:min-h-10"
        onClick={copy}
      >
        {outcome === "copied" ? <CheckIcon /> : <CopyIcon />}
        {text.copy}
      </Button>
      <CopyStatus outcome={outcome} whenFailed={text.notCopied} />
      {/* Only then, or a search of the page would find the text a second time. */}
      {outcome === "copyFailed" && (
        <pre
          ref={show}
          className="wrap-anywhere mt-1 max-h-64 overflow-auto whitespace-pre-wrap rounded-md bg-muted/50 px-3 py-2 font-mono supporting-text"
        >
          {markdown}
        </pre>
      )}
    </div>
  )
}
