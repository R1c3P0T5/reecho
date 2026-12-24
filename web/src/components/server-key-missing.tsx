import { DateTime } from "@/components/date-time"
import { useText } from "@/i18n/language"

type Props = {
  /** Unset for a competition without a connection. */
  lastSuccessAt?: string | null
}

/** Says why nothing can be connected or synced, and what the administrator has to do. */
export function ServerKeyMissing({ lastSuccessAt }: Props) {
  const text = useText().ctfd
  return (
    <div className="flex max-w-message flex-col gap-2 text-pretty">
      <p className="font-medium">{text.serverKeyMissing.title}</p>
      <p>{text.serverKeyMissing.remedy}</p>
      {lastSuccessAt && (
        <p className="text-muted-foreground">
          {text.lastSuccess}: <DateTime>{lastSuccessAt}</DateTime>
        </p>
      )}
    </div>
  )
}
