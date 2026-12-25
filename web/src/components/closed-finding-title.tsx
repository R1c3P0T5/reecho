import { cn } from "cn"
import { ChevronRightIcon } from "lucide-react"

import type { Finding } from "@/api"
import { FindingBadge } from "@/components/finding-badge"
import { UntrustedText } from "@/components/untrusted-text"
import { describeVerdict, effectiveVerdict, findingTitleId } from "@/findings"
import { useText } from "@/i18n/language"

type Props = { finding: Finding; isExpanded: boolean; onToggle: () => void }

/** Expands and collapses the finding. */
export function ClosedFindingTitle({ finding, isExpanded, onToggle }: Props) {
  const text = useText()
  const { number, title, verdicts } = finding
  const verdict = effectiveVerdict(verdicts)
  return (
    <h3 className="supporting-text leading-5">
      <button
        id={findingTitleId(number)}
        type="button"
        aria-expanded={isExpanded}
        onClick={onToggle}
        className="flex w-full cursor-pointer items-center gap-3 rounded-sm text-left outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring max-md:min-h-10 max-md:items-center"
      >
        <FindingBadge finding={finding} />
        <span
          className={cn(
            "min-w-0 flex-1",
            isExpanded ? "wrap-anywhere" : "truncate"
          )}
        >
          <UntrustedText>{title}</UntrustedText>
        </span>
        {verdict && (
          <span className="shrink-0">
            {describeVerdict(verdict, undefined, text)}
          </span>
        )}
        <ChevronRightIcon
          aria-hidden="true"
          className={cn("size-4 shrink-0", isExpanded && "rotate-90")}
        />
      </button>
    </h3>
  )
}
