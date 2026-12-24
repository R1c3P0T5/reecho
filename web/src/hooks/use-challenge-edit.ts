import { useState } from "react"

import {
  type ChallengeDetails,
  type FullChallenge,
  getChallenge,
  RequestError,
} from "@/api"
import {
  type Conflict,
  changesBetween,
  conflictOf,
  hasChanges,
} from "@/challenge-edit"

type Editing = {
  /** The challenge that the edit starts from, whatever others save since. */
  base: FullChallenge
  /** What the form starts from. */
  details: ChallengeDetails
  conflict?: Conflict
}

/** Edits a challenge. After a conflict, the edit goes on from the current challenge and keeps what the user changed. */
export function useChallengeEdit(
  challenge: FullChallenge,
  onSave: (version: number, changes: Partial<ChallengeDetails>) => Promise<void>
) {
  const [editing, setEditing] = useState<Editing>({
    base: challenge,
    details: challenge,
  })

  /** Tells whether the edit is saved. */
  async function save(entered: ChallengeDetails) {
    const { base } = editing
    if (!hasChanges(base, entered)) return true
    const changes = changesBetween(base, entered)
    try {
      await onSave(base.version, changes)
      return true
    } catch (error) {
      const isConflict =
        error instanceof RequestError && error.code === "version_conflict"
      if (!isConflict) throw error
    }
    const current = await getChallenge(base.id)
    const conflict = conflictOf(base, current, entered)
    if (conflict.otherChanges.length === 0) {
      // Others undid their change.
      await onSave(current.version, changes)
      return true
    }
    setEditing({
      base: current,
      details: { ...current, ...changes },
      conflict,
    })
    return false
  }

  return { ...editing, save }
}
