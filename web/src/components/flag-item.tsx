import type { Finding, Flag } from "@/api"
import { Byline } from "@/components/byline"
import { CopyableFlag } from "@/components/copyable-flag"
import { FindingBases } from "@/components/finding-bases"
import { FlagActions } from "@/components/flag-actions"
import { FlagJudgment } from "@/components/flag-judgment"
import { FlagStatusLabel } from "@/components/flag-status-label"
import { flagElementId } from "@/flags"

type Props = {
  flag: Flag
  /** Unset until it is loaded. */
  flagText?: string
  findings: Finding[]
}

export function FlagItem({ flag, flagText, findings }: Props) {
  const { actor, at, based_on, status, judgment } = flag
  return (
    <li className="flex flex-col gap-1 py-3">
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
        {flagText !== undefined && (
          <FlagActions flag={flag} flagText={flagText} />
        )}
      </div>
      {judgment && <FlagJudgment judgment={judgment} />}
    </li>
  )
}
