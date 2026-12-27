import type { Profile } from "@/api"
import { DiscordName } from "@/components/discord-name"
import { MemberBio } from "@/components/member-bio"
import { ProfileLinkList } from "@/components/profile-link-list"
import { SpecialtyPills } from "@/components/specialty-pills"

export const hasProfile = ({ bio, discord, links, specialties }: Profile) =>
  Boolean(bio || discord || links.length || specialties.length)

/** What a member says about themselves. */
export function ProfileDetails({ profile }: { profile: Profile }) {
  const { bio, discord, links, specialties } = profile
  return (
    <>
      <MemberBio bio={bio} className="max-w-message" />
      {specialties.length > 0 && <SpecialtyPills specialties={specialties} />}
      {discord && <DiscordName name={discord} />}
      {links.length > 0 && <ProfileLinkList links={links} />}
    </>
  )
}
