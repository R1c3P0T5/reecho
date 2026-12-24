import { PageTitle } from "@/components/page-title"
import { Spinner } from "@/components/ui/spinner"
import { useText } from "@/i18n/language"

export function SessionCheck() {
  const text = useText()
  return (
    <main className="grid min-h-dvh place-items-center">
      <PageTitle page={text.loading} />
      <h1 className="sr-only">{text.loading}</h1>
      <Spinner aria-hidden="true" />
    </main>
  )
}
