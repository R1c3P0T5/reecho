import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

type Props = {
  label: string
  value: string
  onChange: (value: string) => void
}

/** The user types the name of what they delete. */
export function TypedNameField({ label, value, onChange }: Props) {
  return (
    <Label className="flex flex-col items-start gap-2">
      {label}
      <Input
        value={value}
        autoComplete="off"
        onChange={(event) => onChange(event.target.value)}
      />
    </Label>
  )
}
