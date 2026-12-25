import { Button } from "@/components/ui/button"
import { useText } from "@/i18n/language"

type Props = { showsAll: boolean; count: number; onToggle: () => void }

/** Goes below a timeline that leaves out some members and clients. */
export function ShowAllActors({ showsAll, count, onToggle }: Props) {
  const text = useText()
  return (
    <Button
      variant="ghost"
      aria-expanded={showsAll}
      className="-ml-2.5 self-start aria-expanded:bg-transparent"
      onClick={onToggle}
    >
      {showsAll ? text.dashboard.showLess : text.showAllActors(count)}
    </Button>
  )
}
