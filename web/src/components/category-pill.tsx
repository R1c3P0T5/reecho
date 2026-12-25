import { cn } from "cn"
import type { ComponentProps } from "react"

import { UntrustedText } from "@/components/untrusted-text"

type Props = ComponentProps<"span"> & { category: string }

export function CategoryPill({ category, className, ...props }: Props) {
  return (
    <span
      {...props}
      className={cn(
        "block min-w-0 rounded-[10px] bg-foreground/8 px-2 text-xs leading-5",
        className
      )}
    >
      <UntrustedText>{category}</UntrustedText>
    </span>
  )
}
