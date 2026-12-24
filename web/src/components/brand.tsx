import { productName } from "@/components/page-title"

export function Brand() {
  return (
    <p className="flex h-9 items-center gap-3 overflow-hidden px-2.5 font-semibold">
      <span className="mask-[url(/favicon.svg)] mask-contain size-4 shrink-0 bg-foreground" />
      <span className="sidebar-open:opacity-100 opacity-0 transition-opacity motion-reduce:transition-none">
        {productName}
      </span>
    </p>
  )
}
