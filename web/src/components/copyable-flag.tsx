import { CopyButton } from "@/components/copy-button"
import { CopyStatus } from "@/components/copy-status"
import { FlagText } from "@/components/flag-text"
import { useCopyableCode } from "@/hooks/use-copyable-code"
import { useText } from "@/i18n/language"

export function CopyableFlag({ flagText }: { flagText: string }) {
  const text = useText()
  const { codeElement, copy, outcome } = useCopyableCode(flagText)
  return (
    <>
      <div className="flex items-start gap-1">
        <div className="flex min-w-0 flex-1 py-1.5 max-md:py-2.5">
          <FlagText ref={codeElement}>{flagText}</FlagText>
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
