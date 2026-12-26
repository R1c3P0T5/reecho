import { cn } from "cn"
import { ChevronDownIcon } from "lucide-react"
import { type ReactNode, useState } from "react"

import { MenuChoice } from "@/components/menu-choice"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { UntrustedText } from "@/components/untrusted-text"
import { useText } from "@/i18n/language"
import { visibleText } from "@/visible-text"

type Props = {
  label: string
  /** Names the choice that filters nothing. */
  anyLabel: string
  options: { value: string; label: string; icon?: ReactNode }[]
  /** Empty when it filters nothing. */
  value: string
  onChange: (value: string) => void
}

export function FilterMenu({
  label,
  anyLabel,
  options,
  value,
  onChange,
}: Props) {
  const text = useText()
  const [open, setOpen] = useState(false)
  // A link can name a value that no longer exists.
  const chosen =
    options.find((option) => option.value === value)?.label ?? value

  return (
    <DropdownMenu modal={false} open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger
        render={
          <Button
            variant="secondary"
            aria-label={
              value ? text.labelled(label) + visibleText(chosen) : label
            }
            className={cn(
              "min-w-0 shrink justify-between font-normal max-md:flex-1 max-md:basis-2/5",
              value && "border-foreground bg-secondary-pressed"
            )}
          />
        }
      >
        <span className="max-w-40 truncate">
          {value ? <UntrustedText>{chosen}</UntrustedText> : label}
        </span>
        <ChevronDownIcon className="text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="wrap-anywhere w-auto min-w-40 max-w-72">
        <MenuChoice
          label={label}
          options={[
            { value: "", label: anyLabel },
            ...options.map((option) => ({
              ...option,
              label: visibleText(option.label),
            })),
          ]}
          value={value}
          onChange={(next) => {
            setOpen(false)
            onChange(next)
          }}
        />
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
