import { useRef } from "react"

import type { Finding } from "@/api"
import { UntrustedText } from "@/components/untrusted-text"
import { deadEndsOf, effectiveVerdict } from "@/findings"
import { useScrollArea } from "@/hooks/use-scroll-area"
import { useText } from "@/i18n/language"

/** What the team tried on a challenge and need not try again. */
export function DeadEnds({ findings }: { findings: Finding[] }) {
  const text = useText()
  const area = useRef<HTMLDivElement>(null)
  const scrollArea = useScrollArea(area, text.deadEnds)
  const deadEnds = deadEndsOf(findings)
  if (deadEnds.length === 0) return null
  return (
    <section className="flex flex-col gap-1">
      <h3 className="font-medium">{text.deadEnds}</h3>
      {/* A wrapper, as a list cannot also be a group. */}
      <div
        ref={area}
        {...scrollArea}
        className="max-h-40 overflow-y-auto rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <ul className="wrap-anywhere flex flex-col gap-2">
          {deadEnds.map(({ number, title, verdicts }) => (
            <li key={number}>
              <span className="mr-1 text-muted-foreground tabular-nums">
                #{number}
              </span>
              <UntrustedText>{title}</UntrustedText>
              <p className="text-pretty text-muted-foreground">
                <UntrustedText>
                  {effectiveVerdict(verdicts)?.note ?? ""}
                </UntrustedText>
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
