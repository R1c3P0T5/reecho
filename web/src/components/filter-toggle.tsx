import { Button } from "@/components/ui/button"

type Props = {
  label: string
  /** How many items match, once known. */
  count?: number
  active: boolean
  onChange: (active: boolean) => void
}

/** Shows only the items that match, or all. */
export function FilterToggle({ label, count, active, onChange }: Props) {
  return (
    <Button
      variant="secondary"
      aria-pressed={active}
      className="font-normal aria-pressed:border-foreground aria-pressed:bg-secondary-pressed"
      onClick={() => onChange(!active)}
    >
      {label}
      <span className="text-muted-foreground tabular-nums">{count}</span>
    </Button>
  )
}
