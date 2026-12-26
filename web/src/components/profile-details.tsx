import type { Profile } from "@/api"
import { PersonalWebsite } from "@/components/personal-website"
import { SpecialtyPills } from "@/components/specialty-pills"

export const hasProfile = ({ website, specialties }: Profile) =>
  Boolean(website || specialties.length)

/** What a member says about themselves. */
export function ProfileDetails({ profile }: { profile: Profile }) {
  const { website, specialties } = profile
  return (
    <>
      {website && <PersonalWebsite address={website} />}
      {specialties.length > 0 && <SpecialtyPills specialties={specialties} />}
    </>
  )
}
