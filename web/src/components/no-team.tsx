import { Button } from "@/components/ui/button"
import { useText } from "@/i18n/language"

export function NoTeam({ onCreateTeam }: { onCreateTeam: () => void }) {
  const text = useText()
  return (
    <section className="flex max-w-md flex-col items-start gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="font-medium">{text.noTeam.title}</h2>
        <p className="text-pretty text-muted-foreground">
          {text.noTeam.detail}
        </p>
      </div>
      <Button size="lg" onClick={onCreateTeam}>
        {text.newTeam}
      </Button>
    </section>
  )
}
