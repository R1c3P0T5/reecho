import type { FullChallenge } from "@/api"
import { ReferenceConnection } from "@/components/reference-connection"
import { ReferenceFiles } from "@/components/reference-files"
import { ReferenceFindings } from "@/components/reference-findings"
import { ReferenceFlags } from "@/components/reference-flags"
import { FindingsPath } from "@/hooks/use-finding-numbers"

/** What the team knows about a challenge, to read and to insert while someone writes about it. */
export function WriteupReference({ challenge }: { challenge: FullChallenge }) {
  const { connection, attachments } = challenge
  return (
    // A link to a finding opens it here and does not leave the editor.
    <FindingsPath value={undefined}>
      <div className="flex min-w-0 flex-col gap-6">
        <ReferenceFlags challenge={challenge} />
        {connection && <ReferenceConnection connection={connection} />}
        <ReferenceFindings challenge={challenge} />
        <ReferenceFiles attachments={attachments} source="team" />
        <ReferenceFiles attachments={attachments} source="challenge" />
      </div>
    </FindingsPath>
  )
}
