import type { Finding } from "@/api"
import { Markdown } from "@/components/markdown"
import { UntrustedText } from "@/components/untrusted-text"
import { useText } from "@/i18n/language"

/** What a finding says, in a dialog about it. */
export function FindingText({ finding }: { finding: Finding }) {
  const text = useText()
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <p className="wrap-anywhere font-medium">
        <UntrustedText>{finding.title}</UntrustedText>
      </p>
      {finding.body && (
        <section
          aria-label={text.findingBody}
          // biome-ignore lint/a11y/noNoninteractiveTabindex: the keyboard scrolls it
          tabIndex={0}
          className="max-h-60 overflow-y-auto rounded-md border px-3 py-2 outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Markdown headingsBelow={2}>{finding.body}</Markdown>
        </section>
      )}
    </div>
  )
}
