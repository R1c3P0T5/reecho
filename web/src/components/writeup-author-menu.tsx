import { cn } from "cn"
import { ChevronDownIcon, PenLineIcon } from "lucide-react"
import { useState } from "react"

import type { RequestError, WriteupAuthor } from "@/api"
import { FailureMessage } from "@/components/failure-message"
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
  author: WriteupAuthor | null
  onName: (userId: string) => Promise<void>
  onReset: () => Promise<void>
}

/** Shows who writes the writeup and offers the other members. */
export function WriteupAuthorMenu({
  challengeName,
  author,
  onName,
  onReset,
}: Props) {
  const text = useText()
  const list = text.writeup.list
  const memberNames = useMemberNames()
  const [open, setOpen] = useState(false)
  const [failure, setFailure] = useState<RequestError>()
  const shown = author ? list.writerIs(visibleText(author.name)) : list.noWriter

  async function change(request: () => Promise<void>) {
    setOpen(false)
    setFailure(undefined)
    try {
      await request()
    } catch (error) {
      setFailure(error as RequestError)
    }
  }

  return (
    // Above the link, which covers the row.
    <div className="@4xl:min-w-0 @4xl:shrink relative -ml-2.5 max-w-full shrink-0">
      <DropdownMenu modal={false} open={open} onOpenChange={setOpen}>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="sm"
              aria-label={list.writerOf(visibleText(challengeName), shown)}
              className={cn(
                "-my-1 h-auto min-h-7 max-w-full shrink justify-start whitespace-normal text-left font-normal max-md:-my-2.5 max-md:min-h-10",
                !author && "text-muted-foreground"
              )}
            />
          }
        >
          <PenLineIcon className="text-muted-foreground" />
          <span className="wrap-anywhere min-w-0">
            {author ? <UntrustedText>{author.name}</UntrustedText> : shown}
          </span>
          <ChevronDownIcon className="text-muted-foreground" />
        </DropdownMenuTrigger>
        <DropdownMenuContent className="wrap-anywhere w-auto min-w-40 max-w-72">
          <MenuChoice
            label={list.writer}
            options={[...memberNames].map(([value, name]) => ({
              value,
              label: visibleText(name),
            }))}
            value={author?.id ?? ""}
            onChange={(userId) => change(() => onName(userId))}
          />
          {author?.is_named && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => change(onReset)}>
                {list.defaultWriter}
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {failure && (
        <FailureMessage failure={failure} operation={list.writerNotChanged} />
      )}
    </div>
  )
}
