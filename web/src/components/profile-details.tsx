import { cn } from "cn"

import type { Profile } from "@/api"
import { MemberBio } from "@/components/member-bio"
import { PersonalWebsite } from "@/components/personal-website"
import { SpecialtyPills } from "@/components/specialty-pills"

export const hasProfile = ({ bio, website, specialties }: Profile) =>
  Boolean(bio || website || specialties.length)

type Props = { profile: Profile; bioClassName?: string }

/** What a member says about themselves. */
export function ProfileDetails({ profile, bioClassName }: Props) {
  const { bio, website, specialties } = profile
  return (
    <>
      <MemberBio bio={bio} className={cn("max-w-message", bioClassName)} />
      {website && <PersonalWebsite address={website} />}
      {specialties.length > 0 && <SpecialtyPills specialties={specialties} />}
    </>
  )
}
