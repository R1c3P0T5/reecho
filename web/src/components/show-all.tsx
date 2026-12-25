import { Button } from "@/components/ui/button"
import { useText } from "@/i18n/language"

type Props = {
  showsAll: boolean
  count: number
  /** Stands in for the offer to show all of the count. */
  label?: string
  onToggle: () => void
}

/** Goes below a shortened list. */
export function ShowAll({ showsAll, count, label, onToggle }: Props) {
  const text = useText().dashboard
  return (
    <Button
      variant="ghost"
      aria-expanded={showsAll}
      className="-ml-2.5 self-start aria-expanded:bg-transparent"
      onClick={onToggle}
    >
      {showsAll ? text.showLess : (label ?? text.showAll(count))}
    </Button>
  )
}
