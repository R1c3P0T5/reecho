import type { ReactNode } from "react"

import {
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from "@/components/ui/dropdown-menu"

type Props<T extends string> = {
  label: string
  options: readonly {
    value: T
    label: string
    lang?: string
    icon?: ReactNode
  }[]
  value: T
  onChange: (value: T) => void
}

export function MenuChoice<T extends string>({
  label,
  options,
  value,
  onChange,
}: Props<T>) {
  return (
    <DropdownMenuRadioGroup value={value} onValueChange={onChange}>
      <DropdownMenuLabel className="font-normal text-sm">
        {label}
      </DropdownMenuLabel>
      {options.map((option) => (
        <DropdownMenuRadioItem
          key={option.value}
          value={option.value}
          lang={option.lang}
        >
          {option.icon}
          {option.label}
        </DropdownMenuRadioItem>
      ))}
    </DropdownMenuRadioGroup>
  )
}
