import { cn } from "cn"

import type { Verdict } from "@/api"
import { Byline } from "@/components/byline"
import { LinkedNote } from "@/components/linked-note"
import { LinkedText } from "@/components/linked-text"
import { TimeSince } from "@/components/time-since"
import { describeVerdict } from "@/findings"
import { useText } from "@/i18n/language"

type Props = {
  verdict: Verdict
  /** The one that stood before it. */
  previous?: Verdict
  /** Whether it no longer counts. */
  isPast: boolean
}

export function VerdictItem({ verdict, previous, isPast }: Props) {
  const text = useText()
  const description = (
    <LinkedText>{describeVerdict(verdict, previous, text)}</LinkedText>
  )
  return (
    <li className={cn(isPast && "text-muted-foreground")}>
      <p className="wrap-anywhere text-pretty">
        <span
          className={cn(
            "mr-2 font-medium",
            verdict.status === "confirmed" && !isPast && "text-solved"
          )}
        >
          {verdict.undone_at ? <s>{description}</s> : description}
        </span>
        <LinkedNote>{verdict.note}</LinkedNote>
      </p>
      <Byline actor={verdict.actor} at={verdict.at}>
        {verdict.undone_at && (
          <TimeSince time={verdict.undone_at} phrase={text.undoneAgo} />
        )}
      </Byline>
    </li>
  )
}
