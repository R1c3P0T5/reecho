import { OutsideLink } from "@/components/outside-link"
import { UntrustedText } from "@/components/untrusted-text"
import { useText } from "@/i18n/language"
import { webAddress } from "@/web-address"

/** The website of a member, shown without its scheme. */
export function PersonalWebsite({ address }: { address: string }) {
  const text = useText()
  const url = webAddress(address)
  // The parsed address starts with the host, and escapes what could disguise it.
  const name = url?.href.slice(`${url.protocol}//`.length).replace(/\/$/, "")
  return (
    // The padding keeps the focus ring inside what the clamp cuts.
    <p className="wrap-anywhere -m-0.5 line-clamp-2 p-0.5">
      <span className="sr-only">{text.profile.website}: </span>
      {url && name ? (
        <OutsideLink url={url}>
          <UntrustedText>{name}</UntrustedText>
        </OutsideLink>
      ) : (
        <UntrustedText>{address}</UntrustedText>
      )}
    </p>
  )
}
