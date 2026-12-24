import { type ComponentProps, useRef, useState } from "react"

import { DatePicker } from "@/components/date-picker"
import { FormField } from "@/components/form-field"
import { Input } from "@/components/ui/input"
import { useText } from "@/i18n/language"
import { readDateTime, replaceDate, writeDateTime } from "@/local-date-time"

type Props = Omit<
  ComponentProps<typeof FormField>,
  "children" | "validate" | "hint"
> & {
  defaultValue: string | null
  /** Judges a time that could be read. */
  validate?: (
    entered: string,
    formValues: Record<string, unknown>
  ) => string | null
}

/** Takes a time as text, in the browser's time zone. May stay empty. */
export function DateTimeField({ defaultValue, validate, ...field }: Props) {
  const text = useText()
  const input = useRef<HTMLInputElement>(null)
  const [value, setValue] = useState(() =>
    defaultValue ? writeDateTime(new Date(defaultValue)) : ""
  )

  function validateText(entered: unknown, formValues: Record<string, unknown>) {
    if (!String(entered).trim()) return null
    if (!readDateTime(String(entered))) return text.dateTimeUnreadable
    return validate?.(String(entered), formValues) ?? null
  }

  function focusTime() {
    input.current?.setSelectionRange(value.indexOf(" ") + 1, value.length)
    return input.current
  }

  return (
    <FormField {...field} validate={validateText}>
      <div className="relative">
        <Input
          ref={input}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder="YYYY-MM-DD HH:MM"
          autoComplete="off"
          spellCheck={false}
          className="h-9 pr-10 tabular-nums"
        />
        <DatePicker
          label={text.openCalendar(field.label)}
          date={readDateTime(value)}
          onPick={(date) => setValue(replaceDate(value, date))}
          elementToFocus={focusTime}
        />
      </div>
    </FormField>
  )
}
