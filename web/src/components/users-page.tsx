import { getUsers } from "@/api"
import { PageHeading } from "@/components/page-heading"
import { UsersTable } from "@/components/users-table"
import { WhenLoaded } from "@/components/when-loaded"
import { useLoaded } from "@/hooks/use-loaded"
import { useText } from "@/i18n/language"

type Props = { userId: string; onOwnAccountChanged: () => Promise<void> }

export function UsersPage({ userId, onOwnAccountChanged }: Props) {
  const text = useText().users
  const { loaded, reload, retry } = useLoaded(getUsers, undefined)

  async function reloadAfterChange(changedId: string) {
    // The own role can be gone, and with it this page.
    if (changedId === userId) await onOwnAccountChanged()
    else await reload()
  }

  return (
    <div className="flex max-w-table flex-col gap-8">
      <PageHeading>{text.title}</PageHeading>
      <WhenLoaded loaded={loaded} onRetry={retry}>
        {(users) => (
          <UsersTable
            users={users}
            userId={userId}
            onChanged={reloadAfterChange}
          />
        )}
      </WhenLoaded>
    </div>
  )
}
