import { useText } from "@/i18n/language"

export function NoTeam() {
  const text = useText()
  return (
    <section className="flex max-w-md flex-col gap-1">
      <h2 className="font-medium">{text.noTeam.title}</h2>
      <p className="text-pretty text-muted-foreground">{text.noTeam.detail}</p>
    </section>
  )
}
