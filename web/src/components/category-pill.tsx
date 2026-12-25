import { cn } from "cn"
import type { ComponentProps } from "react"

import { type CategoryKind, categoryKind } from "@/categories"
import { CategoryIcon } from "@/components/category-icon"
import { UntrustedText } from "@/components/untrusted-text"

type Props = ComponentProps<"span"> & { category: string }

const colors: Partial<Record<CategoryKind, string>> = {
  web: "bg-category-web-fill text-category-web",
  pwn: "bg-category-pwn-fill text-category-pwn",
  rev: "bg-category-rev-fill text-category-rev",
  crypto: "bg-category-crypto-fill text-category-crypto",
  forensics: "bg-category-forensics-fill text-category-forensics",
  osint: "bg-category-osint-fill text-category-osint",
}

export function CategoryPill({ category, className, ...props }: Props) {
  const kind = categoryKind(category)

  return (
    <span
      {...props}
      className={cn(
        "block min-w-0 rounded-[10px] px-2 text-xs leading-5",
        (kind && colors[kind]) ?? "bg-foreground/8",
        className
      )}
    >
      <CategoryIcon
        category={category}
        className="mr-1 inline size-3 align-[-0.125em]"
      />
      <UntrustedText>{category}</UntrustedText>
    </span>
  )
}
