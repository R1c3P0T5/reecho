import { useState } from "react"

import type { CTFdAccount, RequestError } from "@/api"
import { FailureMessage } from "@/components/failure-message"
import { MemberOfAccount } from "@/components/member-of-account"
import { UntrustedText } from "@/components/untrusted-text"
import { useText } from "@/i18n/language"

type Props = {
  competitionId: string
  account: CTFdAccount
  isCaptain: boolean
  onChanged: () => Promise<void>
}

export function SolverAccountItem({
  competitionId,
  account,
  isCaptain,
  onChanged,
}: Props) {
  const text = useText().ctfd.accounts
  const [failure, setFailure] = useState<RequestError>()
  const { name, solves, member } = account

  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2">
      <div className="min-w-0">
        <p className="wrap-anywhere font-medium">
          <UntrustedText>{name}</UntrustedText>
        </p>
        <p className="text-muted-foreground">{text.solves(solves)}</p>
      </div>
      {isCaptain ? (
        <MemberOfAccount
          competitionId={competitionId}
          account={account}
          onChanged={onChanged}
          onFailure={setFailure}
        />
      ) : (
        <p className="wrap-anywhere min-w-0">
          {member ? (
            <UntrustedText>{member.name}</UntrustedText>
          ) : (
            <span className="text-muted-foreground">{text.noMember}</span>
          )}
        </p>
      )}
      {failure && (
        <div className="w-full">
          <FailureMessage failure={failure} operation={text.notChanged} />
        </div>
      )}
    </li>
  )
}
