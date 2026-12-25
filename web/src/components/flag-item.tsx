import { cn } from "cn"
import { useLocation } from "react-router"

import type { Finding, Flag, FullChallenge } from "@/api"
import { Byline } from "@/components/byline"
import { CopyableFlag } from "@/components/copyable-flag"
import { FindingBases } from "@/components/finding-bases"
import { FlagActions } from "@/components/flag-actions"
import { FlagJudgment } from "@/components/flag-judgment"
import { FlagStatusLabel } from "@/components/flag-status-label"
import { JudgeFlag } from "@/components/judge-flag"
import { flagElementId } from "@/flags"
import { useFlagControl } from "@/hooks/use-flag-control"

type Props = {
  challenge: FullChallenge
  flag: Flag
  /** Unset until it is loaded. */
  flagText?: string
  findings: Finding[]
}

export function FlagItem({ challenge, flag, flagText, findings }: Props) {
  const { actor, at, based_on, status, judgment } = flag
  const { questions } = useFlagControl()
  const question = questions.get(flag.id)
  const { hash } = useLocation()
  return (
    <li
      className={cn(
        "flex flex-col gap-1 py-3",
        // Focus that follows a click shows no ring.
        hash === `#${flagElementId(flag.id)}` &&
          "rounded-sm outline-1 outline-foreground outline-offset-4 outline-solid"
      )}
    >
      {flagText === undefined ? (
        <p className="py-1.5 text-muted-foreground leading-5 max-md:py-2.5">
          …
        </p>
      ) : (
        <CopyableFlag flagText={flagText} />
      )}
      <Byline actor={actor} at={at}>
        <FindingBases numbers={based_on} findings={findings} />
      </Byline>
      <div className="flex min-h-8 flex-wrap items-center justify-between gap-x-3">
        <p
          id={flagElementId(flag.id)}
          tabIndex={-1}
          className="rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <FlagStatusLabel status={status} />
        </p>
        {flagText !== undefined && !question && (
          <FlagActions flag={flag} flagText={flagText} />
        )}
      </div>
      {judgment && <FlagJudgment judgment={judgment} />}
      {question && (
        <JudgeFlag
          key={question.to}
          challenge={challenge}
          question={question}
        />
      )}
    </li>
  )
}
