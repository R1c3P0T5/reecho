import { cn } from "cn"
import { Link } from "react-router"

import { CenteredPage } from "@/components/centered-page"
import { buttonVariants } from "@/components/ui/button"
import { useText } from "@/i18n/language"

type Props = { problem: { title: string; detail: string } }

export function InviteProblem({ problem }: Props) {
  const text = useText()
  return (
    <CenteredPage title={problem.title} description={problem.detail}>
      <Link
        to="/"
        className={cn(
          buttonVariants({ variant: "outline", size: "lg" }),
          "border-input max-md:min-h-10"
        )}
      >
        {text.toReecho}
      </Link>
    </CenteredPage>
  )
}
