import { useState } from "react"

import { RequestError } from "@/api"
import { type Conflict, changesBetween, conflictOf, type Fields } from "@/edits"

type Editing<Details, Item> = {
  /** What the edit starts from, whatever others save since. */
  base: Item
  /** What the form starts from. */
  details: Details
  conflict?: Conflict<Details>
}

type Options<Details, Item> = {
  item: Item
  fields: Fields<Details>
  load: () => Promise<Item>
  /** `base` is the item of that version. */
  onSave: (
    version: number,
    changes: Partial<Details>,
    base: Item
  ) => Promise<void>
}

/** Edits an item. After a conflict, the edit goes on from the current item and keeps what the user changed. */
export function useEdit<Details, Item extends Details & { version: number }>({
  item,
  fields,
  load,
  onSave,
}: Options<Details, Item>) {
  const [editing, setEditing] = useState<Editing<Details, Item>>({
    base: item,
    details: item,
  })

  /** Tells whether the edit is saved. */
  async function save(entered: Details) {
    const { base } = editing
    const changes = changesBetween(fields, base, entered)
    if (Object.keys(changes).length === 0) return true
    try {
      await onSave(base.version, changes, base)
      return true
    } catch (error) {
      const isConflict =
        error instanceof RequestError && error.code === "version_conflict"
      if (!isConflict) throw error
    }
    const current = await load()
    const conflict = conflictOf(fields, base, current, entered)
    if (conflict.otherChanges.length === 0) {
      // Others undid their change.
      await onSave(current.version, changes, current)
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
