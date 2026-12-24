import { PageHeading } from "@/components/page-heading"
import { ServerStatus } from "@/components/server-status"
import { useText } from "@/i18n/language"

export function Overview() {
  const text = useText()
  return (
    <>
      <PageHeading>{text.overview}</PageHeading>
      <ServerStatus />
    </>
  )
}
