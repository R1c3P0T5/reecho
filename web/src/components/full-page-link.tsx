import { Link } from "react-router"

/** Goes below a section that leaves out part of a page. */
export function FullPageLink({ to, label }: { to: string; label: string }) {
  return (
    <Link
      to={to}
      className="mt-2 inline-block rounded-sm text-muted-foreground underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring max-md:py-2"
    >
      {label}
    </Link>
  )
}
