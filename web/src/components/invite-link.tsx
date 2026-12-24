import { useId, useRef, useState } from "react"

import { Button } from "@/components/ui/button"
import { DialogClose, DialogDescription } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useText } from "@/i18n/language"

export function InviteLink({ token }: { token: string }) {
  const text = useText().inviteCreated
  const inputId = useId()
  const input = useRef<HTMLInputElement>(null)
  const [outcome, setOutcome] = useState<"copied" | "copyFailed">()
  // The fragment never reaches a server or its log.
  const link = `${location.origin}/invite#${token}`

  async function copy() {
    try {
      // Browsers offer the clipboard only over HTTPS and on localhost.
      await navigator.clipboard.writeText(link)
      setOutcome("copied")
    } catch {
      input.current?.select()
      setOutcome("copyFailed")
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <DialogDescription className="text-pretty">
        {text.detail}
      </DialogDescription>
      <div className="flex flex-col gap-2">
        <Label htmlFor={inputId}>{text.link}</Label>
        <div className="flex gap-2">
          <Input
            id={inputId}
            ref={input}
            value={link}
            readOnly
            autoFocus
            onFocus={(event) => event.target.select()}
            className="h-9"
          />
          <Button
            variant="outline"
            className="border-input"
            size="lg"
            onClick={copy}
          >
            {text.copy}
          </Button>
        </div>
        <p role="status" className="min-h-5 text-muted-foreground">
          {outcome && text[outcome]}
        </p>
      </div>
      <DialogClose render={<Button size="lg" className="self-end" />}>
        {text.done}
      </DialogClose>
    </div>
  )
}
