import { Button } from "@/components/ui/button"
import { useText } from "@/i18n/language"

type Props = { showsAll: boolean; count: number; onToggle: () => void }

/** Goes below a shortened list. */
export function ShowAll({ showsAll, count, onToggle }: Props) {
  const text = useText().dashboard
  return (
    <Button
      variant="ghost"
      aria-expanded={showsAll}
      className="-ml-2.5 self-start aria-expanded:bg-transparent"
      onClick={onToggle}
    >
      {showsAll ? text.showLess : text.showAll(count)}
    </Button>
  )
}
