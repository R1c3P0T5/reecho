import { cn } from "cn"
import { useLocation } from "react-router"

import { isSameActor } from "@/actors"
import type { Finding, Flag, FullChallenge } from "@/api"
import { Byline } from "@/components/byline"
import { CopyableFlag } from "@/components/copyable-flag"
import { FindingBases } from "@/components/finding-bases"
import { FlagActions } from "@/components/flag-actions"
import { FlagStatusLabel } from "@/components/flag-status-label"
import { JudgeFlag } from "@/components/judge-flag"
import { LinkedNote } from "@/components/linked-note"
import { flagElementId } from "@/flags"
import { useFlagControl } from "@/hooks/use-flag-control"
import { useNow } from "@/hooks/use-now"
import { formatAge } from "@/i18n/format-duration"
import { useLanguage } from "@/i18n/language"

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
  const { language } = useLanguage()
  const now = useNow()
  const ageOf = (time: string) => formatAge(now - Date.parse(time), language)
  // The same person, saving and judging at a time that reads the same.
  const isSameByline =
    judgment !== null &&
    isSameActor(actor, judgment.actor) &&
    ageOf(at) === ageOf(judgment.at)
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
        <div className="flex flex-wrap items-center gap-x-3">
          <p
            id={flagElementId(flag.id)}
            tabIndex={-1}
            className="rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <FlagStatusLabel status={status} />
          </p>
          {/* Beside the status, the byline is that of the judgment. */}
          {judgment && !isSameByline && (
            <Byline actor={judgment.actor} at={judgment.at} />
          )}
        </div>
        {flagText !== undefined && !question && (
          <FlagActions flag={flag} flagText={flagText} />
        )}
      </div>
      {judgment?.note && (
        <p className="wrap-anywhere text-pretty">
          <LinkedNote>{judgment.note}</LinkedNote>
        </p>
      )}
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
