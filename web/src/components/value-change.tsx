import { UntrustedText } from "@/components/untrusted-text"
import { useText } from "@/i18n/language"

type Value = string | number | null

export function ValueChange({ from, to }: { from: Value; to: Value }) {
  const text = useText()
  const show = (value: Value) =>
    value === null || value === "" ? (
      text.noValue
    ) : (
      <UntrustedText>{String(value)}</UntrustedText>
    )
  return (
    <span className="wrap-anywhere">
      <del className="no-underline">{show(from)}</del> →{" "}
      <ins className="no-underline">{show(to)}</ins>
    </span>
  )
}
