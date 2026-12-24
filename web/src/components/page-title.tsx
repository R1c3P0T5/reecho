export const productName = "Reecho"

export function PageTitle({ page }: { page: string }) {
  return <title>{`${page} · ${productName}`}</title>
}
