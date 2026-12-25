import type { ReactNode } from "react"

import { ChangedText } from "@/components/changed-text"
import { ConnectionLine } from "@/components/connection-line"
import { FileChangeItem } from "@/components/file-change-item"
import { HintChangeItem } from "@/components/hint-change-item"
import { UntrustedText } from "@/components/untrusted-text"
import { ValueChange } from "@/components/value-change"
import type { Revisions } from "@/hooks/use-revisions"
import { useText } from "@/i18n/language"
import { changedFieldsOf, revisionChanges } from "@/revision-changes"

/** What differs between two versions of a challenge, first what a player has to act on. */
export function RevisionComparison({ before, after }: Revisions) {
  const text = useText()
  const changes = revisionChanges(before, after)
  const { files, hints, texts } = changes
  if (changedFieldsOf(changes).length === 0) {
    return (
      <p className="text-muted-foreground">
        {text.challengeVersions.noDifference}
      </p>
    )
  }
  return (
    <dl className="flex min-w-0 flex-col gap-3">
      {files.length > 0 && (
        <ChangedField label={text.files}>
          <ul className="flex flex-col gap-2">
            {files.map((change) => (
              <FileChangeItem key={change.file.attachment} change={change} />
            ))}
          </ul>
        </ChangedField>
      )}
      {texts.includes("connection") && (
        <ChangedField label={text.connection}>
          {before.connection && (
            <del className="wrap-anywhere block font-mono supporting-text text-muted-foreground leading-5">
              <span className="sr-only select-none">{text.removedText} </span>
              <UntrustedText>{before.connection}</UntrustedText>
            </del>
          )}
          {after.connection && (
            <ins className="block no-underline">
              <span className="sr-only select-none">{text.addedText} </span>
              <ConnectionLine connection={after.connection} />
            </ins>
          )}
        </ChangedField>
      )}
      {hints.length > 0 && (
        <ChangedField label={text.hints}>
          <ul className="flex flex-col gap-2">
            {hints.map((change) => (
              <HintChangeItem key={change.id} change={change} />
            ))}
          </ul>
        </ChangedField>
      )}
      {texts.includes("description") && (
        <ChangedField label={text.description}>
          <ChangedText before={before.description} after={after.description} />
        </ChangedField>
      )}
      {(["name", "category", "author"] as const).map(
        (field) =>
          texts.includes(field) && (
            <ChangedField key={field} label={text[field]}>
              <ValueChange from={before[field]} to={after[field]} />
            </ChangedField>
          )
      )}
    </dl>
  )
}

type ChangedFieldProps = { label: string; children: ReactNode }

function ChangedField({ label, children }: ChangedFieldProps) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <dt className="supporting-text text-muted-foreground">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  )
}
