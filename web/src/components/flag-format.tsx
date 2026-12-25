import { useRef } from "react"

import { CopyButton } from "@/components/copy-button"
import { CopyStatus } from "@/components/copy-status"
import { TitledSection } from "@/components/titled-section"
import { useCopy } from "@/hooks/use-copy"
import { useText } from "@/i18n/language"
import { visibleText } from "@/visible-text"

export function FlagFormat({ format }: { format: string }) {
  const text = useText()
  const codeElement = useRef<HTMLElement>(null)
  const { copy, outcome } = useCopy(format, () => {
    if (codeElement.current) {
      getSelection()?.selectAllChildren(codeElement.current)
    }
  })
  return (
    <TitledSection title={text.flagFormat}>
      <div className="flex items-start gap-1 pt-2">
        <code
          ref={codeElement}
          className="wrap-anywhere min-w-0 flex-1 py-1.5 font-mono text-base leading-5 max-md:py-2.5"
        >
          {visibleText(format)}
        </code>
        <CopyButton
          label={text.copyFlagFormat}
          outcome={outcome}
          onCopy={copy}
        />
      </div>
      <CopyStatus outcome={outcome} whenFailed={text.flagFormatNotCopied} />
    </TitledSection>
  )
}
