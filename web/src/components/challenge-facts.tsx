import type { Challenge } from "@/api"
import { UntrustedText } from "@/components/untrusted-text"
import { useText } from "@/i18n/language"

/** The category and points of a challenge, those of them that it has. */
export function ChallengeFacts({ challenge }: { challenge: Challenge }) {
  const text = useText()
  const { category, points } = challenge
  if (!category && points === null) return null
  return (
    <dl className="flex min-w-0 flex-wrap gap-x-4">
      {category && (
        <div className="min-w-0">
          <dt className="sr-only">{text.category}</dt>
          <dd className="wrap-anywhere">
            <UntrustedText>{category}</UntrustedText>
          </dd>
        </div>
      )}
      {points !== null && (
        <div>
          <dt className="sr-only">{text.points}</dt>
          <dd className="tabular-nums">{text.pointCount(points)}</dd>
        </div>
      )}
    </dl>
  )
}
