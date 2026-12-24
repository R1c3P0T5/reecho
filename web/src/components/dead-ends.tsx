import type { Finding } from "@/api"
import { UntrustedText } from "@/components/untrusted-text"
import { deadEndsOf, effectiveVerdict } from "@/findings"
import { useText } from "@/i18n/language"

/** What the team tried on a challenge and need not try again. */
export function DeadEnds({ findings }: { findings: Finding[] }) {
  const text = useText()
  const deadEnds = deadEndsOf(findings)
  if (deadEnds.length === 0) return null
  return (
    <section className="flex flex-col gap-1">
      <h3 className="font-medium">{text.deadEnds}</h3>
      <ul
        // biome-ignore lint/a11y/noNoninteractiveTabindex: the keyboard scrolls it
        tabIndex={0}
        className="wrap-anywhere flex max-h-40 flex-col gap-2 overflow-y-auto rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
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
    </section>
  )
}
