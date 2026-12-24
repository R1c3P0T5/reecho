import { Link } from "react-router"

import { PageHeading } from "@/components/page-heading"
import { useText } from "@/i18n/language"

export function PageNotFound() {
  const text = useText()
  return (
    <>
      <PageHeading>{text.pageNotFound.title}</PageHeading>
      <div className="page-main">
        <p>
          {text.pageNotFound.detail}{" "}
          <Link to="/" className="underline underline-offset-4">
            {text.toCompetitions}
          </Link>
        </p>
      </div>
    </>
  )
}
