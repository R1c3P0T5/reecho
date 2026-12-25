import type { CompetitionLink, FullCompetition } from "@/api"
import { TitledSection } from "@/components/titled-section"
import { WebLink } from "@/components/web-link"
import { useText } from "@/i18n/language"
import { visibleText } from "@/visible-text"
import { webAddress } from "@/web-address"

export const hasLinks = ({ website, ctftime_url, links }: FullCompetition) =>
  Boolean(website || ctftime_url || links.length)

export function CompetitionLinks({
  competition: { website, ctftime_url, links },
}: {
  competition: FullCompetition
}) {
  const text = useText()
  const all = [
    { label: text.website, url: website },
    { label: "CTFtime", url: ctftime_url },
    ...links,
  ].filter(({ url }) => url)
  return (
    <TitledSection title={text.links}>
      <ul className="flex flex-col gap-1 pt-3 max-md:gap-0 max-md:pt-1">
        {all.map((link, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: two links can be equal
          <li key={index} className="wrap-anywhere max-md:py-2.5">
            <NamedLink {...link} />
          </li>
        ))}
      </ul>
    </TitledSection>
  )
}

function NamedLink({ label, url: address }: CompetitionLink) {
  const url = webAddress(address)
  const name = visibleText(label)
  if (!url) return name
  return (
    <WebLink url={url} text={label}>
      {name}
    </WebLink>
  )
}
