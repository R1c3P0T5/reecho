import { cn } from "cn"
import { ChevronDownIcon } from "lucide-react"

import type { WriteupAuthor } from "@/api"
import { MenuChoice } from "@/components/menu-choice"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { UntrustedText } from "@/components/untrusted-text"
import { useMemberNames } from "@/hooks/use-member-names"
import { useText } from "@/i18n/language"
import { visibleText } from "@/visible-text"

type Props = {
  challengeName: string
  /** Null for nobody. */
  writer: WriteupAuthor | null
  onName: (userId: string) => void
  onReset: () => void
}

/** Shows who writes the writeup and offers the other members. */
export function WriteupAuthorMenu({
  challengeName,
  writer,
  onName,
  onReset,
}: Props) {
  const text = useText().writeup.list
  const memberNames = useMemberNames()
  const shown = writer ? text.writerIs(visibleText(writer.name)) : text.noWriter

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="sm"
            data-control="writer"
            aria-label={text.writerOf(visibleText(challengeName), shown)}
            className={cn(
              "h-auto min-h-7 max-w-full shrink justify-start whitespace-normal px-1.5 text-left font-normal max-md:min-h-10",
              !writer && "text-muted-foreground"
            )}
          />
        }
      >
        <span className="wrap-anywhere min-w-0">
          {writer ? (
            <UntrustedText>{writer.name}</UntrustedText>
          ) : (
            text.unassigned
          )}
        </span>
        <ChevronDownIcon className="text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="wrap-anywhere w-auto min-w-40 max-w-72">
        <MenuChoice
          label={text.writer}
          options={[...memberNames].map(([value, name]) => ({
            value,
            label: visibleText(name),
          }))}
          value={writer?.id ?? ""}
          onChange={onName}
        />
        {writer?.is_named && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={onReset}>
              {text.defaultWriter}
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
