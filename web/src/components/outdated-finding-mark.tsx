import type { Finding } from "@/api"
import { changesAfterFinding } from "@/challenge-versions"
import { useChallengeVersions } from "@/hooks/use-challenge-versions"
import { useFieldNames } from "@/hooks/use-field-names"
import { useText } from "@/i18n/language"

/** Says that the description or files changed after a finding was written. */
export function OutdatedFindingMark({ finding }: { finding: Finding }) {
  const text = useText()
  const { loaded } = useChallengeVersions()
  const { phrase } = useFieldNames()
  const versions = loaded.state === "loaded" ? loaded.value.versions : []
  const fields = changesAfterFinding(versions, finding)
  return (
    <strong className="wrap-anywhere font-medium text-foreground">
      <bdi>
        {fields.length > 0
          ? text.challengeVersions.writtenBefore(phrase(fields))
          : text.beforeUpdate}
      </bdi>
    </strong>
  )
}
