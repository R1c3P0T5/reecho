import { useState } from "react"

import type { Member } from "@/api"
import { ActionsMenu } from "@/components/actions-menu"
import { ChangeRole, type RoleChange } from "@/components/change-role"
import { RemoveMember } from "@/components/remove-member"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import type { Text } from "@/i18n/en"
import { useText } from "@/i18n/language"

type Props = {
  member: Member
  teamId: string
  isYou: boolean
  onChanged: () => Promise<void>
}

function roleChangeOf(
  { role }: Member,
  isYou: boolean,
  text: Text
): RoleChange {
  if (role === "member") return { role: "captain", ...text.makeCaptain }
  return { role: "member", ...(isYou ? text.stepDown : text.makeMember) }
}

/** What a captain can do with a member. */
export function MemberActions({ member, teamId, isYou, onChanged }: Props) {
  const text = useText()
  const [changingRole, setChangingRole] = useState(false)
  const [removing, setRemoving] = useState(false)
  const roleChange = roleChangeOf(member, isYou, text)
  return (
    <>
      <ActionsMenu itemName={member.name}>
        <DropdownMenuItem onClick={() => setChangingRole(true)}>
          {roleChange.action}
        </DropdownMenuItem>
        {!isYou && (
          <DropdownMenuItem
            variant="destructive"
            onClick={() => setRemoving(true)}
          >
            {text.removeMember.action}
          </DropdownMenuItem>
        )}
      </ActionsMenu>
      <ChangeRole
        member={member}
        teamId={teamId}
        change={roleChange}
        open={changingRole}
        onOpenChange={setChangingRole}
        onChanged={onChanged}
      />
      <RemoveMember
        member={member}
        teamId={teamId}
        open={removing}
        onOpenChange={setRemoving}
        onRemoved={onChanged}
      />
    </>
  )
}
