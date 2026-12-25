import { cn } from "cn"
import { ChevronRightIcon } from "lucide-react"
import { useState } from "react"

import type { Finding } from "@/api"
import { Comments } from "@/components/comments"
import { FindingBadge } from "@/components/finding-badge"
import { FindingStatusLabel } from "@/components/finding-status-label"
import { InsertButton } from "@/components/insert-button"
import { Markdown } from "@/components/markdown"
import { UntrustedText } from "@/components/untrusted-text"
import { VerdictItem } from "@/components/verdict-item"
import { effectiveVerdict, findingElementId } from "@/findings"
import { insertParagraphs } from "@/markdown-edits"
import { findingMarkdown } from "@/writeup-reference"

type Props = { finding: Finding; isSelected: boolean }

/** One line until someone expands it or follows a link to it. */
export function ReferenceFinding({ finding, isSelected }: Props) {
  const { number, title, body, status, verdicts, comments } = finding
  const [isExpanded, setIsExpanded] = useState(isSelected)
  const [wasSelected, setWasSelected] = useState(isSelected)
  if (wasSelected !== isSelected) {
    setWasSelected(isSelected)
    if (isSelected) setIsExpanded(true)
  }
  const standing = effectiveVerdict(verdicts)

  return (
    <li
      id={findingElementId(number)}
      tabIndex={-1}
      className="flex flex-col gap-1 py-2 outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <h3>
        <button
          type="button"
          aria-expanded={isExpanded}
          onClick={() => setIsExpanded(!isExpanded)}
          className="flex w-full cursor-pointer items-start gap-2 rounded-sm text-left leading-6 outline-none focus-visible:ring-2 focus-visible:ring-ring max-md:min-h-10 max-md:items-center"
        >
          <FindingBadge finding={finding} />
          <span className="wrap-anywhere min-w-0 flex-1 font-medium">
            <UntrustedText>{title}</UntrustedText>
          </span>
          <ChevronRightIcon
            aria-hidden="true"
            className={cn("my-1 size-4 shrink-0", isExpanded && "rotate-90")}
          />
        </button>
      </h3>
      <div className="flex items-center justify-between gap-2">
        <FindingStatusLabel status={status} />
        <InsertButton
          name={`#${number}`}
          edit={insertParagraphs(findingMarkdown(finding))}
        />
      </div>
      {isExpanded && (
        <div className="flex min-w-0 flex-col gap-2 pt-1">
          {body && <Markdown headingsBelow={3}>{body}</Markdown>}
          {verdicts.length > 0 && (
            <ol className="flex flex-col gap-2 border-t pt-2">
              {verdicts.map((verdict, index) => (
                <VerdictItem
                  key={verdict.version}
                  verdict={verdict}
                  previous={effectiveVerdict(verdicts.slice(0, index))}
                  isPast={verdict !== standing}
                />
              ))}
            </ol>
          )}
          {comments.length > 0 && (
            <div className="border-t pt-2">
              <Comments comments={comments} headingsBelow={3} />
            </div>
          )}
        </div>
      )}
    </li>
  )
}
