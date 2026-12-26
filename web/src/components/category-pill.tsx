import { cn } from "cn"
import type { ComponentProps } from "react"

import { categoryColor } from "@/categories"
import { CategoryIcon } from "@/components/category-icon"
import { UntrustedText } from "@/components/untrusted-text"

type Props = ComponentProps<"span"> & { category: string }

export function CategoryPill({ category, className, ...props }: Props) {
  const color = categoryColor(category)

  return (
    <span
      {...props}
      className={cn(
        "block min-w-0 rounded-[10px] px-2 text-xs leading-5",
        color ? [color.fill, color.text] : "bg-foreground/8",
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
