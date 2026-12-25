import { cn } from "cn"
import { type ReactNode, useId } from "react"

import { CompletionOption } from "@/components/completion-option"
import { CompletionPopup } from "@/components/completion-popup"
import { FindingStatusLabel } from "@/components/finding-status-label"
import { StateLabel } from "@/components/state-label"
import { UntrustedText } from "@/components/untrusted-text"
import type { ReferenceCompletion } from "@/hooks/use-reference-completion"
import { useText } from "@/i18n/language"
import type { Reference } from "@/references"

export function ReferenceCompletionList({
  completion,
}: {
  completion: ReferenceCompletion
}) {
  const text = useText()
  const { listId, anchor, found, leftOut } = completion
  const { activeIndex, setActive, choose } = completion

  function option(reference: Reference, index: number) {
    return (
      <CompletionOption
        key={
          reference.kind === "finding"
            ? reference.finding.number
            : reference.challenge.id
        }
        id={`${listId}-${index}`}
        isActive={index === activeIndex}
        onPoint={() => setActive(index)}
        onChoose={() => choose(reference)}
        className="flex items-center gap-2"
      >
        <ReferenceEntry reference={reference} />
      </CompletionOption>
    )
  }
  const findings = found.filter(({ kind }) => kind === "finding").length
  const options = found.map(option)

  return (
    <CompletionPopup
      listId={listId}
      anchor={anchor}
      open={found.length > 0}
      label={text.editor.references}
      announcement={
        leftOut > 0
          ? `${text.editor.referencesFound(found.length)} ${text.editor.moreMatches(leftOut)}`
          : text.editor.referencesFound(found.length)
      }
      className="max-h-[min(20rem,var(--available-height))] w-88 max-w-(--available-width)"
      footer={
        leftOut > 0 && (
          <p className="px-2 py-1 text-muted-foreground text-xs">
            {text.editor.moreMatches(leftOut)}
          </p>
        )
      }
    >
      {findings > 0 && (
        <ReferenceGroup heading={text.findings}>
          {options.slice(0, findings)}
        </ReferenceGroup>
      )}
      {found.length > findings && (
        <ReferenceGroup heading={text.editor.challenges}>
          {options.slice(findings)}
        </ReferenceGroup>
      )}
    </CompletionPopup>
  )
}

function ReferenceGroup({
  heading,
  children,
}: {
  heading: string
  children: ReactNode
}) {
  const headingId = useId()
  return (
    // biome-ignore lint/a11y/useSemanticElements: a listbox groups its options with this role
    <div role="group" aria-labelledby={headingId}>
      <div
        id={headingId}
        role="presentation"
        className="px-2 pt-1.5 pb-0.5 font-medium text-muted-foreground text-xs"
      >
        {heading}
      </div>
      {children}
    </div>
  )
}

function ReferenceEntry({ reference }: { reference: Reference }) {
  if (reference.kind === "challenge") {
    const { name, state } = reference.challenge
    return (
      <>
        <span className="min-w-0 flex-1 truncate">
          <UntrustedText>{name}</UntrustedText>
        </span>
        <span className="shrink-0 supporting-text">
          <StateLabel state={state} />
        </span>
      </>
    )
  }
  const { number, title, status } = reference.finding
  const isClosed = status !== "open" && status !== "confirmed"
  return (
    <>
      <span className="shrink-0 text-muted-foreground tabular-nums">
        #{number}
      </span>
      <span
        className={cn(
          "min-w-0 flex-1 truncate",
          isClosed && "text-muted-foreground"
        )}
      >
        <UntrustedText>{title}</UntrustedText>
      </span>
      <FindingStatusLabel status={status} />
    </>
  )
}
