import { actorName } from "@/actors"
import type { BoardChallenge } from "@/api"
import { lastWorker, latestWorker } from "@/claims"
import { TimeSince } from "@/components/time-since"
import { UntrustedText } from "@/components/untrusted-text"
import { useNow } from "@/hooks/use-now"
import { useText } from "@/i18n/language"

/** What an open challenge has from before: its findings, and who worked on it last. */
export function EarlierWork({ challenge }: { challenge: BoardChallenge }) {
  const text = useText()
  // Work that ran out on this page is newer than what the board says.
  const ranOut = lastWorker(challenge.claims, useNow())
  const last = latestWorker(
    [ranOut, challenge.last_worker].flatMap((worker) => worker ?? [])
  )
  const { open, confirmed, closed } = challenge.findings
  const findings = open + confirmed + closed

  return (
    <p className="truncate">
      {findings > 0 && `${text.findingCount(findings)} · `}
      {last && (
        <>
          <UntrustedText>{actorName(last.actor)}</UntrustedText>
          {" · "}
          <TimeSince time={last.ended_at} phrase={text.ago} />
        </>
      )}
    </p>
  )
}
