import { Field } from "@base-ui/react/field"

import { UntrustedText } from "@/components/untrusted-text"
import { useText } from "@/i18n/language"

/** Describes the flag field with the format that the competition gives. */
export function FlagFormatNote({ format }: { format: string }) {
  const text = useText()
  return (
    <Field.Description className="wrap-anywhere flex flex-wrap items-baseline gap-x-2 text-muted-foreground">
      <span>{text.flagFormat}</span>{" "}
      <code className="min-w-0 whitespace-pre-wrap font-mono text-foreground">
        <UntrustedText>{format}</UntrustedText>
      </code>
    </Field.Description>
  )
}
