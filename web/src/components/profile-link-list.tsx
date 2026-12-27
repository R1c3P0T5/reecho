import { ProfileLink } from "@/components/profile-link"
import { useText } from "@/i18n/language"

export function ProfileLinkList({ links }: { links: string[] }) {
  const text = useText()
  return (
    <ul
      aria-label={text.profile.links}
      className="flex min-w-0 max-w-message flex-col items-start gap-1 max-md:gap-0"
    >
      {links.map((address) => (
        <li key={address} className="min-w-0 max-md:py-1.5">
          <ProfileLink address={address} />
        </li>
      ))}
    </ul>
  )
}
