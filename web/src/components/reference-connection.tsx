import { InsertButton } from "@/components/insert-button"
import { TitledSection } from "@/components/titled-section"
import { UntrustedText } from "@/components/untrusted-text"
import { useText } from "@/i18n/language"
import { codeBlock, insertParagraphs } from "@/markdown-edits"

export function ReferenceConnection({ connection }: { connection: string }) {
  const text = useText()
  return (
    <TitledSection title={text.connection}>
      <div className="flex items-start justify-between gap-2 py-2">
        <code className="wrap-anywhere min-w-0 py-1 font-mono supporting-text leading-5">
          <UntrustedText>{connection}</UntrustedText>
        </code>
        <InsertButton
          name={text.connection}
          edit={insertParagraphs(codeBlock(connection))}
        />
      </div>
    </TitledSection>
  )
}
