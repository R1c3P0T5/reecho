import { categoryIcon } from "@/categories"

type Props = { category: string; className: string }

export function CategoryIcon({ category, className }: Props) {
  const Icon = categoryIcon(category)
  return <Icon className={className} aria-hidden="true" />
}
