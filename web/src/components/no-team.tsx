import { PlusIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { useText } from "@/i18n/language"

export function NoTeam({ onCreateTeam }: { onCreateTeam: () => void }) {
  const text = useText()
  return (
    <div className="page-main">
      <section className="flex max-w-message flex-col items-start gap-4 xl:max-w-none">
        <div className="flex flex-col gap-1">
          <h2 className="font-semibold">{text.noTeam.title}</h2>
          <p className="text-pretty text-muted-foreground">
            {text.noTeam.detail}
          </p>
        </div>
        <Button size="lg" onClick={onCreateTeam}>
          <PlusIcon data-icon="inline-start" />
          {text.newTeam}
        </Button>
      </section>
    </div>
  )
}
