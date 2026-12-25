import { useDescribeClaim } from "@/hooks/use-describe-claim"
import type { TimedClaim } from "@/timed-claim"

/** What someone worked on, when, and what came of it. */
export function ClaimDescription({ timed }: { timed: TimedClaim }) {
  const [title, ...lines] = useDescribeClaim()(timed)
  return (
    <div className="flex flex-col items-start gap-0.5 supporting-text">
      <span className="wrap-anywhere font-medium">
        <bdi>{title}</bdi>
      </span>
      {lines.map((line, at) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the lines never move
        <span key={at} className="wrap-anywhere tabular-nums">
          <bdi>{line}</bdi>
        </span>
      ))}
    </div>
  )
}
