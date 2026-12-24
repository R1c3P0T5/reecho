import { type ReactNode, useMemo, useState } from "react"

import {
  type Finding,
  type FindingDetails,
  type FullChallenge,
  getChallenge,
} from "@/api"
import { EditFinding } from "@/components/edit-finding"
import { findingElementId } from "@/findings"
import { FindingControlContext } from "@/hooks/use-finding-control"

type Props = {
  challenge: FullChallenge
  onEdit: (
    number: number,
    version: number,
    changes: Partial<FindingDetails>
  ) => Promise<void>
  children: ReactNode
}

/** Gives the findings below it their actions, with the dialogs. They outlast a finding that leaves the list. */
export function FindingControls({ challenge, onEdit, children }: Props) {
  const { findings } = challenge
  const [edited, setEdited] = useState<{ finding: Finding; open: boolean }>()
  const actions = useMemo(
    () => ({
      challenge,
      edit: (finding: Finding) => setEdited({ finding, open: true }),
    }),
    [challenge]
  )

  async function load(wanted: number) {
    const { findings } = await getChallenge(challenge.id)
    // Findings are never deleted.
    return findings.find(({ number }) => number === wanted) as Finding
  }

  return (
    <FindingControlContext value={actions}>
      {children}
      {edited && (
        <EditFinding
          finding={edited.finding}
          findings={findings}
          load={() => load(edited.finding.number)}
          open={edited.open}
          onClose={() => setEdited({ ...edited, open: false })}
          onSave={(version, changes) =>
            onEdit(edited.finding.number, version, changes)
          }
          elementToFocus={() =>
            document.getElementById(findingElementId(edited.finding.number))
          }
        />
      )}
    </FindingControlContext>
  )
}
