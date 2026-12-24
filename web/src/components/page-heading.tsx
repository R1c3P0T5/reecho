import { useLocation } from "react-router"

import { PageTitle } from "@/components/page-title"
import { UntrustedText } from "@/components/untrusted-text"

let loading = true
for (const action of ["pointerdown", "keydown"]) {
  addEventListener(action, () => {
    loading = false
  })
}

// Loading a page leaves the focus alone.
function focusUnlessLoading(heading: HTMLHeadingElement | null) {
  if (!heading) return
  if (!loading) heading.focus()
  loading = false
}

export function PageHeading({ children }: { children: string }) {
  const { key } = useLocation()
  return (
    <>
      <PageTitle page={children} />
      <h1
        key={key}
        ref={focusUnlessLoading}
        tabIndex={-1}
        className="wrap-anywhere font-semibold text-xl leading-7 outline-none"
      >
        <UntrustedText>{children}</UntrustedText>
      </h1>
    </>
  )
}
