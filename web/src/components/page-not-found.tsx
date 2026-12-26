import { ButtonLink } from "@/components/button-link"
import { PageHeading } from "@/components/page-heading"
import { useText } from "@/i18n/language"

export function PageNotFound() {
  const text = useText()
  return (
    <>
      <PageHeading>{text.pageNotFound.title}</PageHeading>
      <div className="page-main">
        <div className="flex flex-col items-start gap-3">
          <p className="text-muted-foreground">{text.pageNotFound.detail}</p>
          <ButtonLink to="/" size="default">
            {text.toHome}
          </ButtonLink>
        </div>
      </div>
    </>
  )
}
