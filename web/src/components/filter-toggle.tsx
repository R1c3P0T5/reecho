import { Button } from "@/components/ui/button"

type Props = {
  label: string
  /** How many items match. */
  count: number
  active: boolean
  onChange: (active: boolean) => void
}

/** Shows only the items that match, or all. */
export function FilterToggle({ label, count, active, onChange }: Props) {
  return (
    <Button
      variant="outline"
      aria-pressed={active}
      className="border-input font-normal max-md:flex-1 max-md:basis-2/5 aria-pressed:border-foreground aria-pressed:bg-secondary"
      onClick={() => onChange(!active)}
    >
      {label}
      <span className="text-muted-foreground tabular-nums">{count}</span>
    </Button>
  )
}
