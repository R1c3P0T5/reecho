import type { CTFdAccount } from "@/api"
import { SolverAccountItem } from "@/components/solver-account-item"
import { TitledSection } from "@/components/titled-section"
import { useText } from "@/i18n/language"

type Props = {
  competitionId: string
  accounts: CTFdAccount[]
  isCaptain: boolean
  onChanged: () => Promise<void>
}

/** Lists the CTFd accounts that solved something, with the member of each. */
export function SolverAccounts({
  competitionId,
  accounts,
  isCaptain,
  onChanged,
}: Props) {
  const text = useText().ctfd.accounts
  if (accounts.length === 0) return null

  return (
    <TitledSection title={text.title}>
      <ul className="divide-y border-b">
        {accounts.map((account) => (
          <SolverAccountItem
            key={account.id}
            competitionId={competitionId}
            account={account}
            isCaptain={isCaptain}
            onChanged={onChanged}
          />
        ))}
      </ul>
      {accounts.some(({ member }) => !member) && (
        <p className="text-pretty pt-4 text-muted-foreground">
          {text.unassigned}
        </p>
      )}
    </TitledSection>
  )
}
