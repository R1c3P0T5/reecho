import { useRef } from "react"

import { CopyButton } from "@/components/copy-button"
import { CopyStatus } from "@/components/copy-status"
import { useCopyableCode } from "@/hooks/use-copyable-code"
import { useScrollArea } from "@/hooks/use-scroll-area"
import { useText } from "@/i18n/language"
import { visibleLines } from "@/visible-text"

export function CodeBlock({ code }: { code: string }) {
  const text = useText().markdown
  const { codeElement, copy, outcome } = useCopyableCode(code)
  const area = useRef<HTMLPreElement>(null)
  const scrollArea = useScrollArea(area, text.codeBlock)

  return (
    <div>
      <div className="contain-inline-size flex items-start rounded-md border bg-muted/50">
        <pre
          ref={area}
          {...scrollArea}
          className="max-h-96 min-w-0 flex-1 overflow-auto rounded-md px-3 py-2 font-mono text-[0.8125rem] leading-5 outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <code ref={codeElement}>{visibleLines(code)}</code>
        </pre>
        <CopyButton
          label={text.copyCode}
          outcome={outcome}
          onCopy={copy}
          size="icon-sm"
          className="m-1"
        />
      </div>
      <CopyStatus outcome={outcome} whenFailed={text.copyFailed} />
    </div>
  )
}
