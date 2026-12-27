import type { Profile } from "@/api"
import { MemberBio } from "@/components/member-bio"
import { ProfileLinkList } from "@/components/profile-link-list"
import { SpecialtyPills } from "@/components/specialty-pills"

export const hasProfile = ({ bio, links, specialties }: Profile) =>
  Boolean(bio || links.length || specialties.length)

/** What a member says about themselves. */
export function ProfileDetails({ profile }: { profile: Profile }) {
  const { bio, links, specialties } = profile
  return (
    <>
      <MemberBio bio={bio} className="max-w-message" />
      {specialties.length > 0 && <SpecialtyPills specialties={specialties} />}
      {links.length > 0 && <ProfileLinkList links={links} />}
    </>
  )
}
