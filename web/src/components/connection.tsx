import { ConnectionLine } from "@/components/connection-line"
import { TitledSection } from "@/components/titled-section"
import { useText } from "@/i18n/language"

export function Connection({ connection }: { connection: string }) {
  return (
    <TitledSection title={useText().connection}>
      <div className="pt-1">
        <ConnectionLine connection={connection} />
      </div>
    </TitledSection>
  )
}
