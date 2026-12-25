import { UntrustedText } from "@/components/untrusted-text"
import { useText } from "@/i18n/language"

/** The local files that a text names and the team does not have. */
export function MissingFiles({ addresses }: { addresses: string[] }) {
  const text = useText().writeup.import
  if (addresses.length === 0) return null
  return (
    <section className="supporting-text flex flex-col gap-1">
      <h2>{text.missing(addresses.length)}</h2>
      <ul className="max-h-40 overflow-y-auto text-muted-foreground">
        {addresses.map((address) => (
          <li key={address} className="wrap-anywhere">
            <UntrustedText>{address}</UntrustedText>
          </li>
        ))}
      </ul>
    </section>
  )
}
