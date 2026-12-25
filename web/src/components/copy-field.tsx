import { CheckIcon, CopyIcon } from "lucide-react"
import { useId, useRef } from "react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useCopy } from "@/hooks/use-copy"
import { useText } from "@/i18n/language"

type Props = { label: string; value: string }

/** Shows a value that is there to be copied, and takes the focus. */
export function CopyField({ label, value }: Props) {
  const text = useText().copyField
  const inputId = useId()
  const input = useRef<HTMLInputElement>(null)
  const { copy, outcome } = useCopy(value, () => input.current?.select())

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={inputId}>{label}</Label>
      <div className="flex gap-2">
        <Input
          id={inputId}
          ref={input}
          value={value}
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
          {outcome === "copied" ? (
            <CheckIcon data-icon="inline-start" />
          ) : (
            <CopyIcon data-icon="inline-start" />
          )}
          {text.copy}
        </Button>
      </div>
      <p role="status" className="min-h-5 text-muted-foreground">
        {outcome && text[outcome]}
      </p>
    </div>
  )
}
