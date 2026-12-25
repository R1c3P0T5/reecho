import { useRef } from "react"

import { CopyButton } from "@/components/copy-button"
import { CopyStatus } from "@/components/copy-status"
import { FlagText } from "@/components/flag-text"
import { useCopy } from "@/hooks/use-copy"
import { useText } from "@/i18n/language"

export function CopyableFlag({ flagText }: { flagText: string }) {
  const text = useText()
  const code = useRef<HTMLElement>(null)
  const { copy, outcome } = useCopy(flagText, () => {
    if (code.current) getSelection()?.selectAllChildren(code.current)
  })
  return (
    <>
      <div className="flex items-start gap-1">
        <div className="flex min-w-0 flex-1 py-1.5 max-md:py-2.5">
          <FlagText ref={code}>{flagText}</FlagText>
        </div>
        <CopyButton
          label={text.copyFlag}
          outcome={outcome}
          onCopy={copy}
          className="-mr-2 max-md:-mr-3"
        />
      </div>
      <CopyStatus outcome={outcome} whenFailed={text.textNotCopied} />
    </>
  )
}
