import { useRef } from "react"

import type { Finding, FindingDetails } from "@/api"
import { ChangedText } from "@/components/changed-text"
import { EditConflict } from "@/components/edit-conflict"
import { FindingForm } from "@/components/finding-form"
import { FormDialog } from "@/components/form-dialog"
import { ValueChange } from "@/components/value-change"
import { type Conflict, findingFields, hasChanges } from "@/edits"
import { listed } from "@/findings"
import { useEdit } from "@/hooks/use-edit"
import { useFindingControl } from "@/hooks/use-finding-control"
import { enteredFields } from "@/hooks/use-late-failure"
import { useUnsavedInput } from "@/hooks/use-unsaved-input"
import { useText } from "@/i18n/language"

type EditProps = {
  finding: Finding
  findings: Finding[]
  /** Gives the finding as it is now. */
  load: () => Promise<Finding>
  onSave: (version: number, changes: Partial<FindingDetails>) => Promise<void>
  onSaved: () => void
}

type Props = Omit<EditProps, "onSaved"> & {
  open: boolean
  onClose: () => void
  elementToFocus: () => HTMLElement | null
}

export function EditFinding({ open, onClose, elementToFocus, ...edit }: Props) {
  const text = useText()
  return (
    <FormDialog
      title={text.editFinding(`#${edit.finding.number}`)}
      open={open}
      onOpenChange={onClose}
      elementToFocus={elementToFocus}
      className="sm:max-w-2xl"
    >
      <Edit {...edit} onSaved={onClose} />
    </FormDialog>
  )
}

/** Starts anew each time the dialog opens. */
function Edit({ finding, findings, load, onSave, onSaved }: EditProps) {
  const text = useText()
  const { challenge } = useFindingControl()
  const entered = useRef<Partial<FindingDetails>>({})
  const { base, details, conflict, save } = useEdit<FindingDetails, Finding>({
    pageItem: challenge,
    subject: `${challenge.id} #${finding.number} edit`,
    title: (text) => text.editFinding(`#${finding.number}`),
    describe: ({ title, body, based_on = [] }, text) =>
      enteredFields([
        [text.findingTitle, title],
        [text.findingBody, body],
        [text.basedOnLabel, listed(based_on, text)],
      ]),
    item: finding,
    fields: findingFields,
    load,
    onSave,
  })
  useUnsavedInput(() =>
    hasChanges(findingFields, base, { ...details, ...entered.current })
  )
  const labels = {
    title: text.findingTitle,
    body: text.findingBody,
    based_on: text.basedOnLabel,
  }
  return (
    <>
      {conflict && (
        <EditConflict
          key={base.version}
          title={text.editConflict.finding}
          conflict={conflict}
          labels={labels}
          showChange={(field) => (
            <FieldChange field={field} conflict={conflict} />
          )}
        />
      )}
      <FindingForm
        // The fields read their first value only.
        key={`form ${base.version}`}
        details={details}
        earlier={findings.filter(({ number }) => number < finding.number)}
        submitLabel={text.save}
        pendingLabel={text.saving}
        onSubmit={async (entered) => {
          if (await save(entered)) onSaved()
        }}
        onChange={(changes) => {
          entered.current = { ...entered.current, ...changes }
        }}
      />
    </>
  )
}

type FieldChangeProps = {
  field: keyof FindingDetails
  conflict: Conflict<FindingDetails>
}

function FieldChange({ field, conflict }: FieldChangeProps) {
  const text = useText()
  const { before, after } = conflict
  switch (field) {
    case "title":
      return <ValueChange from={before.title} to={after.title} />
    case "body":
      return <ChangedText before={before.body} after={after.body} />
    case "based_on":
      return (
        <ValueChange
          from={listed(before.based_on, text)}
          to={listed(after.based_on, text)}
        />
      )
  }
}
