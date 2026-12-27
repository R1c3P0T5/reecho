import { DownloadIcon } from "lucide-react"
import { type KeyboardEvent, useId, useState } from "react"

import { type CTFtimeEvent, getCTFtimeEvent } from "@/api"
import { FailureMessage } from "@/components/failure-message"
import { PendingButton } from "@/components/pending-button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useSubmit } from "@/hooks/use-submit"
import { useText } from "@/i18n/language"
import { normalizeEntered } from "@/local-date-time"
import { isComposing } from "@/shortcut"

type Props = {
  /** The event that the competition links to. */
  defaultValue: string
  onRead: (event: CTFtimeEvent) => void
}

/** Reads an event from CTFtime. It stands outside the form, which Enter here must not send. */
export function CTFtimeEventField({ defaultValue, onRead }: Props) {
  const text = useText()
  const [entered, setEntered] = useState(defaultValue)
  const { submit, failure, pending } = useSubmit(async (event: string) =>
    onRead(await getCTFtimeEvent(event))
  )
  const id = useId()
  const hintId = useId()
  const read = () => submit(normalizeEntered(entered))

  function readOnEnter(event: KeyboardEvent) {
    if (event.key !== "Enter" || isComposing(event)) return
    event.preventDefault()
    read()
  }

  return (
    <div className="flex max-w-xl flex-col gap-2">
      <Label htmlFor={id}>{text.ctftime.event}</Label>
      <div className="flex gap-2">
        <Input
          id={id}
          value={entered}
          onChange={(event) => setEntered(event.target.value)}
          onKeyDown={readOnEnter}
          inputMode="url"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          aria-describedby={hintId}
          aria-invalid={failure && !pending ? true : undefined}
          className="min-w-0 flex-1"
        />
        <PendingButton
          variant="secondary"
          size="default"
          icon={DownloadIcon}
          label={text.ctftime.import}
          pendingLabel={text.ctftime.importing}
          pending={pending}
          onClick={read}
        />
      </div>
      <p id={hintId} className="text-muted-foreground">
        {text.ctftime.eventHint}
      </p>
      {failure && !pending && <FailureMessage failure={failure} />}
    </div>
  )
}
