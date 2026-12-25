import { ButtonLink } from "@/components/button-link"
import { CenteredPage } from "@/components/centered-page"
import { useText } from "@/i18n/language"

type Props = { problem: { title: string; detail: string } }

export function InviteProblem({ problem }: Props) {
  const text = useText()
  return (
    <CenteredPage title={problem.title} description={problem.detail}>
      <ButtonLink to="/">{text.toReecho}</ButtonLink>
    </CenteredPage>
  )
}
