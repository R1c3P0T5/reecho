import { getUsers } from "@/api"
import { PageHeading } from "@/components/page-heading"
import { UserItem } from "@/components/user-item"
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
    <div className="page-main">
      <PageHeading>{text.title}</PageHeading>
      <WhenLoaded loaded={loaded} onRetry={retry}>
        {(users) => (
          <ul className="max-w-list divide-y border-y">
            {users.map((user) => (
              <UserItem
                key={user.id}
                user={user}
                isYou={user.id === userId}
                onChanged={() => reloadAfterChange(user.id)}
              />
            ))}
          </ul>
        )}
      </WhenLoaded>
    </div>
  )
}
