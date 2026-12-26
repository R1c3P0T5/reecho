import { HomeLink } from "@/components/home-link"
import { productName } from "@/components/page-title"

export function Brand() {
  return (
    <HomeLink className="h-9 gap-3 overflow-hidden px-2.5 max-md:h-10">
      <span className="mask-[url(/favicon.svg)] mask-contain size-4 shrink-0 bg-foreground" />
      <span className="sidebar-open:opacity-100 opacity-0 transition-opacity motion-reduce:transition-none">
        {productName}
      </span>
    </HomeLink>
  )
}
