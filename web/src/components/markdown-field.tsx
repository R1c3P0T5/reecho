import type { Token } from "marked"
import { type ReactNode, useState } from "react"

import { FormField } from "@/components/form-field"
import type { MarkdownVariant } from "@/components/markdown"
import { MarkdownEditor } from "@/components/markdown-editor"
import { useText } from "@/i18n/language"

const byteLength = (text: string) => new TextEncoder().encode(text).length

type Props = {
  name: string
  label: string
  defaultValue?: string
  /** What to say when the field is empty. Without it, the field is optional. */
  missing?: string
  maxBytes: number
  /** The level of the heading that the text belongs to. */
  headingsBelow: number
  /** How the preview shows the text. */
  variant?: MarkdownVariant
  /** How the preview reads the text. */
  parse?: (text: string) => Token[]
  /** What the text is written from, for a tab of its own. */
  reference?: ReactNode
  onChange?: (text: string) => void
}

export function MarkdownField({
  name,
  label,
  defaultValue = "",
  missing,
  maxBytes,
  headingsBelow,
  variant,
  parse,
  reference,
  onChange,
}: Props) {
  const text = useText().editor
  const [value, setValue] = useState(defaultValue)

  function describeSize() {
    const bytes = byteLength(value)
    if (bytes > maxBytes) return text.tooLong(bytes, maxBytes)
    if (bytes > maxBytes * 0.9) return text.bytesUsed(bytes, maxBytes)
  }

  function validate(entered: unknown) {
    const bytes = byteLength(String(entered))
    if (bytes > maxBytes) return text.tooLong(bytes, maxBytes)
    return missing && !String(entered).trim() ? missing : null
  }

  return (
    <FormField
      name={name}
      label={label}
      hint={describeSize()}
      validate={validate}
    >
      <MarkdownEditor
        value={value}
        onChange={(next) => {
          setValue(next)
          onChange?.(next)
        }}
        required={missing !== undefined}
        headingsBelow={headingsBelow}
        variant={variant}
        parse={parse}
        reference={reference}
      />
    </FormField>
  )
}
