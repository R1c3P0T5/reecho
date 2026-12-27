import { OutsideLink } from "@/components/outside-link"
import { UntrustedText } from "@/components/untrusted-text"
import { webAddress } from "@/web-address"

/** A link on a profile, shown without its scheme. */
export function ProfileLink({ address }: { address: string }) {
  const url = webAddress(address)
  // The parsed address starts with the host, and escapes what could disguise it.
  const name = url?.href.slice(`${url.protocol}//`.length).replace(/\/$/, "")
  return (
    // The padding keeps the focus ring inside what the clamp cuts.
    <p className="wrap-anywhere -m-0.5 line-clamp-2 p-0.5">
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
