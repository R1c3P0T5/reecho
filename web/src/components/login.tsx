import type { User } from "@/api"
import { CenteredPage } from "@/components/centered-page"
import { FrontendUpdateNotice } from "@/components/frontend-update-notice"
import { LoginBackground } from "@/components/login-background"
import { LoginForm } from "@/components/login-form"
import { NoticeStack } from "@/components/notice-stack"
import { productName } from "@/components/page-title"
import { useText } from "@/i18n/language"

type Props = { expired: boolean; onEnter: (user: User) => void }

export function Login({ expired, onEnter }: Props) {
  const text = useText()
  return (
    <NoticeStack>
      <CenteredPage
        title={text.logIn}
        heading={productName}
        description={expired ? text.sessionEnded : text.logInTo(location.host)}
      >
        <LoginBackground />
        <LoginForm onEnter={onEnter} />
      </CenteredPage>
      <FrontendUpdateNotice />
    </NoticeStack>
  )
}
