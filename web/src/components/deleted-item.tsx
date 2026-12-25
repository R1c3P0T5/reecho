import { Undo2Icon } from "lucide-react"

import { type DeletedItem as Item, isGone } from "@/api"
import { DateTime } from "@/components/date-time"
import { FailureMessage } from "@/components/failure-message"
import { NamedSentence } from "@/components/named-sentence"
import { PendingButton } from "@/components/pending-button"
import { UntrustedText } from "@/components/untrusted-text"
import { useSubmit } from "@/hooks/use-submit"
import { useText } from "@/i18n/language"

type Props<Restored> = {
  item: Item
  restore: (id: string) => Promise<Restored>
  onRestored: (restored: Restored, former: Item) => Promise<void>
  onGone: (item: Item) => Promise<void>
}

/** A deleted team or competition that can still be restored. */
export function DeletedItem<Restored>({
  item,
  restore,
  onRestored,
  onGone,
}: Props<Restored>) {
  const text = useText().deletedItem
  const { submit, failure, pending } = useSubmit<void>(async () => {
    let restored: Restored
    try {
      restored = await restore(item.id)
    } catch (error) {
      if (!isGone(error)) throw error
      return onGone(item)
    }
    await onRestored(restored, item)
  })
  return (
    <li className="flex flex-col gap-2 py-3">
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="wrap-anywhere font-medium">
            <UntrustedText>{item.name}</UntrustedText>
          </p>
          <p className="text-pretty text-muted-foreground">
            <NamedSentence
              sentence={text.deletedBy}
              names={{ actor: item.deleted_by.name }}
            />{" "}
            <DateTime>{item.deleted_at}</DateTime>
          </p>
          <p className="text-pretty text-muted-foreground">
            {text.purgedAt} <DateTime>{item.purged_at}</DateTime>
          </p>
        </div>
        <PendingButton
          variant="outline"
          className="border-input"
          size="default"
          icon={Undo2Icon}
          label={text.restore}
          pendingLabel={text.restoring}
          pending={pending}
          onClick={() => submit()}
        />
      </div>
      {failure && !pending && <FailureMessage failure={failure} />}
    </li>
  )
}
