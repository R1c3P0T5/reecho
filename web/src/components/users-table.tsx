import { cn } from "cn"
import type { ReactNode } from "react"

import type { UserSummary } from "@/api"
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { UserRow } from "@/components/user-row"
import { useText } from "@/i18n/language"

type Props = {
  users: UserSummary[]
  userId: string
  onChanged: (changedId: string) => Promise<void>
}

/** Stacks each row where the columns do not fit. */
export function UsersTable({ users, userId, onChanged }: Props) {
  const text = useText().users
  const { columns } = text
  return (
    <div className="@container">
      {/* The roles keep the table semantics that a changed display drops. */}
      <Table
        role="table"
        aria-label={text.title}
        className="@max-3xl:block table-fixed border-t"
      >
        <TableHeader role="rowgroup" className="@max-3xl:sr-only">
          <TableRow role="row" className="hover:bg-transparent">
            <ColumnHeader>{columns.name}</ColumnHeader>
            <ColumnHeader>{columns.teams}</ColumnHeader>
            <ColumnHeader>{columns.invitedBy}</ColumnHeader>
            <ColumnHeader className="w-40 text-right">
              {columns.created}
            </ColumnHeader>
            <ColumnHeader className="w-40 text-right">
              {columns.lastLogin}
            </ColumnHeader>
            <ColumnHeader className="w-12">
              <span className="sr-only">{columns.actions}</span>
            </ColumnHeader>
          </TableRow>
        </TableHeader>
        <TableBody
          role="rowgroup"
          className="@max-3xl:block border-b [&_tr:last-child]:border-b-0"
        >
          {users.map((user) => (
            <UserRow
              key={user.id}
              user={user}
              isYou={user.id === userId}
              onChanged={() => onChanged(user.id)}
            />
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

function ColumnHeader({
  className,
  children,
}: {
  className?: string
  children: ReactNode
}) {
  return (
    <TableHead
      role="columnheader"
      className={cn(
        "supporting-text h-8 whitespace-normal font-normal text-muted-foreground",
        className
      )}
    >
      {children}
    </TableHead>
  )
}
