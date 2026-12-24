import { ChevronDownIcon, UserIcon } from "lucide-react"
import { useState } from "react"

import type { RequestError } from "@/api"
import { FailureMessage } from "@/components/failure-message"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { UntrustedText } from "@/components/untrusted-text"
import { useMemberNames } from "@/hooks/use-member-names"
import { useText } from "@/i18n/language"
import { visibleText } from "@/visible-text"

type Props = {
  /** IDs of members. */
  assignees: string[]
  onAssign: (userId: string) => Promise<void>
  onUnassign: (userId: string) => Promise<void>
}

/** Shows who is assigned and changes it. */
export function Assignees({ assignees, onAssign, onUnassign }: Props) {
  const text = useText()
  const memberNames = useMemberNames()
  const [failure, setFailure] = useState<RequestError>()
  const names =
    assignees
      .flatMap((id) => memberNames.get(id) ?? [])
      .join(text.listSeparator) || text.noAssignees

  async function change(userId: string, assigned: boolean) {
    setFailure(undefined)
    try {
      await (assigned ? onAssign(userId) : onUnassign(userId))
    } catch (error) {
      setFailure(error as RequestError)
    }
  }

  return (
    <>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              aria-label={text.labelled(text.assignees) + visibleText(names)}
              className="-mx-2.5 min-w-0 max-w-full font-normal"
            />
          }
        >
          <UserIcon className="size-3.5" />
          <span className="max-w-72 truncate">
            <UntrustedText>{names}</UntrustedText>
          </span>
          <ChevronDownIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent className="wrap-anywhere w-auto min-w-40 max-w-72">
          <DropdownMenuGroup>
            <DropdownMenuLabel>{text.assignees}</DropdownMenuLabel>
            {[...memberNames].map(([id, name]) => (
              <DropdownMenuCheckboxItem
                key={id}
                checked={assignees.includes(id)}
                onCheckedChange={(checked) => change(id, checked)}
              >
                <UntrustedText>{name}</UntrustedText>
              </DropdownMenuCheckboxItem>
            ))}
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      {failure && (
        <div className="basis-full">
          <FailureMessage failure={failure} operation={text.notAssigned} />
        </div>
      )}
    </>
  )
}
