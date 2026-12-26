import { CenteredPage } from "@/components/centered-page"
import { useText } from "@/i18n/language"

/** Stands in for a page that cannot be drawn. */
export function RenderFailure() {
  const text = useText()
  return (
    <CenteredPage
      title={text.renderFailure.title}
      heading={text.renderFailure.title}
      description={text.renderFailure.detail}
    >
      {/* Loads the page anew: what is in memory led to the failure. */}
      <a href="/" className="standalone-link self-start font-medium">
        {text.toReecho}
      </a>
    </CenteredPage>
  )
}
