import type { CompetitionFormat } from "@/api"
import { CompetitionWeight } from "@/components/competition-weight"
import { Badge } from "@/components/ui/badge"
import { useText } from "@/i18n/language"

type Props = { format: CompetitionFormat; weight: number | null }

/** What competitions are compared by. What is unknown takes no room. */
export function FormatAndWeight({ format, weight }: Props) {
  const text = useText()
  if (!format && weight === null) return null
  return (
    <div className="flex min-h-6 flex-wrap items-center gap-x-3 gap-y-1">
      {format && <Badge variant="secondary">{text.formats[format]}</Badge>}
      {weight !== null && <CompetitionWeight weight={weight} />}
    </div>
  )
}
