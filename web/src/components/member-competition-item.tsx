import { ChevronRightIcon } from "lucide-react"
import { useState } from "react"

import type { MemberCompetition } from "@/api"
import { CategoryCounts } from "@/components/category-counts"
import { MemberChallenges } from "@/components/member-challenges"
import { UntrustedText } from "@/components/untrusted-text"
import { useText } from "@/i18n/language"

type Props = { competition: MemberCompetition; openAtFirst: boolean }

export function MemberCompetitionItem({ competition, openAtFirst }: Props) {
  const text = useText()
  const [isOpen, setIsOpen] = useState(openAtFirst)
  const { name, solved, worked_on } = competition
  const header = (
    <>
      <h3 className="wrap-anywhere min-w-0 font-medium">
        <UntrustedText>{name}</UntrustedText>
      </h3>
      <span className="ml-auto whitespace-nowrap text-muted-foreground tabular-nums">
        {text.memberPage.solved(solved.length)}
      </span>
    </>
  )
  if (solved.length === 0 && worked_on.length === 0) {
    return (
      <li className="flex min-h-10 items-center gap-3 py-2 pl-5.5">{header}</li>
    )
  }
  return (
    <li>
      <details
        open={isOpen}
        onToggle={(event) => setIsOpen(event.currentTarget.open)}
        className="group"
      >
        <summary className="cursor-pointer list-none rounded-sm py-2 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset [&::-webkit-details-marker]:hidden">
          <span className="flex min-h-6 items-center gap-3">
            <ChevronRightIcon className="-mr-1.5 size-4 shrink-0 group-open:rotate-90" />
            {header}
          </span>
          {solved.length > 0 && (
            <CategoryCounts solves={solved} className="pt-1 pl-5.5" />
          )}
        </summary>
        {solved.length > 0 && <MemberChallenges challenges={solved} />}
        {worked_on.length > 0 && (
          <>
            <h4 className="supporting-text pl-5.5 text-muted-foreground">
              {text.memberPage.workedOn}
            </h4>
            <MemberChallenges challenges={worked_on} />
          </>
        )}
      </details>
    </li>
  )
}
