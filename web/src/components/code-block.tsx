import { useRef } from "react"

import type { CodeLanguage } from "@/code-language"
import { CopyButton } from "@/components/copy-button"
import { CopyStatus } from "@/components/copy-status"
import { HighlightedCode } from "@/components/highlighted-code"
import { useCopyableCode } from "@/hooks/use-copyable-code"
import { useHighlight } from "@/hooks/use-highlight"
import { useScrollArea } from "@/hooks/use-scroll-area"
import { useText } from "@/i18n/language"

type Props = { code: string; language?: CodeLanguage }

export function CodeBlock({ code, language }: Props) {
  const text = useText().markdown
  const { codeElement, copy, outcome } = useCopyableCode(code)
  const area = useRef<HTMLPreElement>(null)
  const scrollArea = useScrollArea(area, text.codeBlock)
  const ranges = useHighlight(code, language)

  return (
    <div>
      <div className="contain-inline-size flex items-start rounded-md border bg-muted/50 print:block print:box-decoration-clone">
        <pre
          ref={area}
          {...scrollArea}
          className="max-h-96 min-w-0 flex-1 overflow-auto rounded-md px-3 py-2 font-mono text-[0.8125rem] leading-5 outline-none focus-visible:ring-2 focus-visible:ring-ring print:max-h-none print:overflow-visible print:whitespace-pre-wrap"
        >
          <code ref={codeElement}>
            <HighlightedCode code={code} ranges={ranges} />
          </code>
        </pre>
        <CopyButton
          label={text.copyCode}
          outcome={outcome}
          onCopy={copy}
          size="icon-sm"
          className="m-1 print:hidden"
        />
      </div>
      <CopyStatus outcome={outcome} whenFailed={text.copyFailed} />
    </div>
  )
}
