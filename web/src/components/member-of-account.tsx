import {
  type CTFdAccount,
  chooseCTFdAccountMember,
  type RequestError,
  resetCTFdAccountMember,
} from "@/api"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { UntrustedText } from "@/components/untrusted-text"
import { useMemberNames } from "@/hooks/use-member-names"
import { useText } from "@/i18n/language"
import { visibleText } from "@/visible-text"

/** No user ID is this short. */
const byName = "name"

type Props = {
  competitionId: string
  account: CTFdAccount
  onChanged: () => Promise<void>
  /** Takes undefined when a new choice is sent. */
  onFailure: (failure: RequestError | undefined) => void
}

/** Chooses the member of an account. */
export function MemberOfAccount({
  competitionId,
  account,
  onChanged,
  onFailure,
}: Props) {
  const text = useText().ctfd.accounts
  const memberNames = useMemberNames()
  const options = [...memberNames].map(([value, name]) => ({
    value,
    label: visibleText(name),
  }))
  if (account.is_chosen) options.push({ value: byName, label: text.byName })

  async function choose(value: string) {
    onFailure(undefined)
    try {
      if (value === byName) {
        await resetCTFdAccountMember(competitionId, account.id)
      } else {
        await chooseCTFdAccountMember(competitionId, account.id, value)
      }
      await onChanged()
    } catch (error) {
      onFailure(error as RequestError)
    }
  }

  return (
    <Select
      items={options}
      value={account.member?.id ?? null}
      onValueChange={(value) => choose(value as string)}
    >
      <SelectTrigger
        aria-label={text.memberOf(visibleText(account.name))}
        className="w-48 max-w-full data-placeholder:text-foreground max-md:data-[size=default]:h-10"
      >
        <SelectValue className="min-w-0" placeholder={text.chooseMember} />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false}>
        <SelectGroup>
          {options.map(({ value, label }) => (
            <SelectItem
              key={value}
              value={value}
              className="wrap-anywhere max-md:min-h-10 *:whitespace-normal"
            >
              <UntrustedText>{label}</UntrustedText>
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}
