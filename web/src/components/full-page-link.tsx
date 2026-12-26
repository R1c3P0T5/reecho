import { ArrowRightIcon } from "lucide-react"
import { Link } from "react-router"

/** Goes below a section that leaves out part of a page. */
export function FullPageLink({ to, label }: { to: string; label: string }) {
  return (
    <Link
      to={to}
      className="standalone-link mt-2 inline-flex items-center gap-1.5 self-start font-medium max-md:py-2"
    >
      {label}
      <ArrowRightIcon className="size-3.5 shrink-0" aria-hidden="true" />
    </Link>
  )
}
