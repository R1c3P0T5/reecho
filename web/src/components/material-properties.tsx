import type { FullChallenge } from "@/api"
import { AttachmentSection } from "@/components/attachment-section"
import { Connection } from "@/components/connection"
import { Flags } from "@/components/flags"
import { PropertyRow } from "@/components/property-row"
import { UntrustedText } from "@/components/untrusted-text"
import { useText } from "@/i18n/language"

type Props = {
  challenge: FullChallenge
  onUploaded: () => Promise<void>
}

/** The flags of a challenge, what it is and what there is to solve it with. */
export function MaterialProperties({ challenge, onUploaded }: Props) {
  const text = useText()
  const { category, points, connection } = challenge
  return (
    <div className="flex min-w-0 flex-col gap-8">
      <Flags challenge={challenge} />
      {(category || points !== null) && (
        <dl className="flex flex-col gap-2">
          {category && (
            <PropertyRow name={text.category}>
              <UntrustedText>{category}</UntrustedText>
            </PropertyRow>
          )}
          {points !== null && (
            <PropertyRow name={text.points}>
              <span className="tabular-nums">{points}</span>
            </PropertyRow>
          )}
        </dl>
      )}
      {connection && <Connection connection={connection} />}
      <AttachmentSection
        challenge={challenge}
        source="challenge"
        onUploaded={onUploaded}
      />
      <AttachmentSection
        challenge={challenge}
        source="team"
        onUploaded={onUploaded}
      />
    </div>
  )
}
