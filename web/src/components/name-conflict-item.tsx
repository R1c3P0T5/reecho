import { useState } from "react"

import type { Challenge, NameConflict } from "@/api"
import { FormDialog } from "@/components/form-dialog"
import { LinkToCTFdForm } from "@/components/link-to-ctfd-form"
import { Button } from "@/components/ui/button"
import { UntrustedText } from "@/components/untrusted-text"
import {
  conflictsHeadingId,
  ctfdStateId,
  itemId,
  linkedMessageId,
  useFocusAfterDialogUnmount,
  useItemToFocus,
} from "@/hooks/use-item-to-focus"
import { useText } from "@/i18n/language"
import { visibleText } from "@/visible-text"

type Props = {
  conflict: NameConflict
  challenges: Challenge[]
  onLinked: (name: string) => Promise<void>
}

export function NameConflictItem({ conflict, challenges, onLinked }: Props) {
  const text = useText().ctfd.nameConflicts
  const [linking, setLinking] = useState(false)
  const { setItemToFocus, takeItemToFocus } = useItemToFocus()
  const { name } = conflict
  const elementId = itemId("conflict", conflict.challenge)
  useFocusAfterDialogUnmount(
    linking,
    elementId,
    conflictsHeadingId,
    ctfdStateId
  )
  // The board can lag behind the conflicts.
  const challenge = challenges.find(({ id }) => id === conflict.challenge)

  async function showLinked() {
    // This dialog can go together with the item.
    setItemToFocus(linkedMessageId)
    const refreshed = onLinked(name)
    // The link is made even if the list cannot be refreshed.
    setLinking(false)
    await refreshed
  }

  return (
    <li id={elementId} className="flex items-center justify-between gap-4 py-2">
      <div className="min-w-0">
        <p className="wrap-anywhere font-medium">
          <UntrustedText>{name}</UntrustedText>
        </p>
        {challenge && (
          <p className="wrap-anywhere text-muted-foreground">
            <UntrustedText>{text.describe(challenge)}</UntrustedText>
          </p>
        )}
      </div>
      <Button
        variant="outline"
        size="lg"
        className="border-input max-md:min-h-10"
        aria-label={text.linkNamed(visibleText(name))}
        onClick={() => setLinking(true)}
      >
        {text.link}
      </Button>
      <FormDialog
        title={text.linkTitle}
        open={linking}
        onOpenChange={setLinking}
        elementToFocus={takeItemToFocus}
      >
        <LinkToCTFdForm
          conflict={conflict}
          challenges={challenges}
          onLinked={showLinked}
        />
      </FormDialog>
    </li>
  )
}
