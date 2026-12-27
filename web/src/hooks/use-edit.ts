import { useEffect, useState } from "react"

import { RequestError } from "@/api"
import { type Conflict, changesBetween, conflictOf, type Fields } from "@/edits"
import { useDraft } from "@/hooks/use-draft"
import {
  type EnteredField,
  type LinkedPage,
  useLateFailure,
} from "@/hooks/use-late-failure"
import { useStableCallback } from "@/hooks/use-stable-callback"
import type { Text } from "@/i18n/en"

type Editing<Details, Item> = {
  /** What the edit starts from, whatever others save since. */
  base: Item
  /** What the form starts from. */
  details: Details
  /** Changes when the form has to start anew. */
  formNumber: number
  conflict?: Conflict<Details>
}

/** An edit that failed after its form was gone. */
type Draft<Details, Item> = { base: Item; entered: Details }

type Options<Details, Item> = {
  /** The challenge or competition of the page, which a notice names. */
  pageItem: { name: string }
  /** Names the item, for the draft. */
  subject: string
  /** Names the form. */
  title: (text: Text) => string
  /** Lists the changes as the user entered them, for a notice that can show them. */
  describe?: (changes: Partial<Details>, text: Text) => EnteredField[]
  item: Item
  fields: Fields<Details>
  load: () => Promise<Item>
  /** `base` is the item of that version. */
  onSave: (
    version: number,
    changes: Partial<Details>,
    base: Item
  ) => Promise<void>
  /**
   * Set when the input is kept as typed, and outlives the form until its caller forgets it.
   * A late failure leads to this page and leaves the draft, which can hold newer words.
   */
  draftPage?: LinkedPage
}

/** Edits an item. After a conflict, the edit goes on from the current item and keeps what the user changed. */
export function useEdit<Details, Item extends Details & { version: number }>({
  pageItem,
  subject,
  title,
  describe,
  item,
  fields,
  load,
  onSave,
  draftPage,
}: Options<Details, Item>) {
  const draft = useDraft<Draft<Details, Item>>(subject)
  const [editing, setEditing] = useState<Editing<Details, Item>>(() => {
    const { base, entered } = draft.initial
    return base && entered
      ? continued(base, item, entered)
      : { base: item, details: item, formNumber: 0 }
  })
  const takeOverLate = useLateFailure()
  const forgetDraft = useStableCallback(draft.forget)
  // A failure that comes later keeps it again, also while the next form is open.
  const keepsAsTyped = draftPage !== undefined
  useEffect(
    () => (keepsAsTyped ? undefined : forgetDraft),
    [keepsAsTyped, forgetDraft]
  )

  /** Goes on from the current item with what the user changed. */
  function continued(
    base: Item,
    current: Item,
    entered: Details,
    formNumber = 0
  ): Editing<Details, Item> {
    const conflict = conflictOf(fields, base, current, entered)
    return {
      base: current,
      details: { ...current, ...changesBetween(fields, base, entered) },
      formNumber,
      conflict: conflict.otherChanges.length > 0 ? conflict : undefined,
    }
  }

  /** For a form that stays open after a save, because more has to succeed. */
  function goOnFrom(saved: Item) {
    setEditing(({ details, formNumber }) => ({
      base: saved,
      details,
      formNumber,
    }))
  }

  /** Gives the edit that the user has to look at again, if there is one. */
  async function send(entered: Details) {
    const { base } = editing
    const changes = changesBetween(fields, base, entered)
    if (Object.keys(changes).length === 0) return
    try {
      await onSave(base.version, changes, base)
      return
    } catch (error) {
      const isConflict =
        error instanceof RequestError && error.code === "version_conflict"
      if (!isConflict) throw error
      const current = await load()
      const next = continued(base, current, entered, editing.formNumber + 1)
      if (next.conflict) return { next, error }
      // Others undid their change.
      await onSave(current.version, changes, current)
    }
  }

  /** Tells whether the edit is saved. */
  async function save(entered: Details) {
    const keepLate = (error: unknown) => {
      const { base } = editing
      // The session is over, although the page can still be there.
      const isKept = (error as RequestError).status !== 401
      const isLate = takeOverLate(
        pageItem,
        error,
        isKept ? (text) => text.inputKept(text.quoted(title(text))) : undefined,
        describe &&
          ((text) => describe(changesBetween(fields, base, entered), text)),
        isKept ? draftPage : undefined
      )
      if (isLate && isKept && !draftPage) draft.keep({ base, entered })
      return isLate
    }
    try {
      const refused = await send(entered)
      if (!refused) return true
      if (!keepLate(refused.error)) setEditing(refused.next)
      return false
    } catch (error) {
      keepLate(error)
      throw error
    }
  }

  const keep = (entered: Details) => draft.keep({ base: editing.base, entered })

  return { ...editing, save, goOnFrom, keep, forget: forgetDraft }
}
