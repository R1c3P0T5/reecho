import { visibleText } from "@/visible-text"

export const productName = "Reecho"

export function PageTitle({ page }: { page: string }) {
  return <title>{`${visibleText(page)} · ${productName}`}</title>
}
