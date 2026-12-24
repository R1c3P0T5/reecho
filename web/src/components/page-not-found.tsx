import { Link } from "react-router"

import { PageHeading } from "@/components/page-heading"
import { useText } from "@/i18n/language"

export function PageNotFound() {
  const text = useText()
  return (
    <>
      <PageHeading>{text.pageNotFound.title}</PageHeading>
      <p>
        {text.pageNotFound.detail}{" "}
        <Link to="/" className="underline underline-offset-4">
          {text.pageNotFound.home}
        </Link>
      </p>
    </>
  )
}
