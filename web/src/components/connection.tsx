import { useRef } from "react"
import { CopyButton } from "@/components/copy-button"
import { CopyStatus } from "@/components/copy-status"
import { TitledSection } from "@/components/titled-section"
import { WebLink } from "@/components/web-link"
import { useCopy } from "@/hooks/use-copy"
import { useText } from "@/i18n/language"
import { visibleText } from "@/visible-text"
import { webAddress } from "@/web-address"

export function Connection({ connection }: { connection: string }) {
  const text = useText()
  const codeElement = useRef<HTMLElement>(null)
  const { copy, outcome } = useCopy(connection, () => {
    if (codeElement.current) {
      getSelection()?.selectAllChildren(codeElement.current)
    }
  })
  // The URL parser would take a note behind the address for a part of it.
  const url = /\s/.test(connection) ? null : webAddress(connection)
  const shown = visibleText(connection)

  return (
    <TitledSection title={text.connection}>
      <div className="flex items-start gap-1 pt-1">
        <code
          ref={codeElement}
          className="wrap-anywhere min-w-0 flex-1 py-1.5 font-mono text-[13px] leading-5 max-md:py-2.5"
        >
          {url ? (
            <WebLink url={url} text={connection}>
              {shown}
            </WebLink>
          ) : (
            shown
          )}
        </code>
        <CopyButton
          label={text.copyConnection}
          outcome={outcome}
          onCopy={copy}
          className="-mr-2 max-md:-mr-3"
        />
      </div>
      <CopyStatus outcome={outcome} whenFailed={text.textNotCopied} />
    </TitledSection>
  )
}
