import { useState } from "react"

import type { User } from "@/api"
import { PageHeading } from "@/components/page-heading"
import { PasswordForm } from "@/components/password-form"
import { UntrustedText } from "@/components/untrusted-text"
import { useText } from "@/i18n/language"

export function UserSettings({ user }: { user: User }) {
  const text = useText()
  const [changed, setChanged] = useState(false)
  return (
    <>
      <PageHeading>{text.userSettings}</PageHeading>
      <div className="page-main">
        <section className="flex flex-col gap-2">
          <h2 className="font-medium">{text.account}</h2>
          <dl className="grid grid-cols-[auto_1fr] gap-x-8 gap-y-1">
            <dt className="text-muted-foreground">{text.name}</dt>
            <dd className="wrap-anywhere">
              <UntrustedText>{user.name}</UntrustedText>
            </dd>
            <dt className="text-muted-foreground">{text.role}</dt>
            <dd>{user.is_admin ? text.administrator : text.user}</dd>
          </dl>
        </section>
        <section
          className="flex max-w-form flex-col gap-4"
          onInput={() => setChanged(false)}
        >
          <div>
            <h2 className="font-medium">{text.password}</h2>
            <p className="text-muted-foreground">{text.passwordChangeEffect}</p>
          </div>
          <PasswordForm
            userName={user.name}
            submitLabel={text.changePassword}
            onChanged={() => setChanged(true)}
          />
          <p role="status">{changed && text.passwordChanged}</p>
        </section>
      </div>
    </>
  )
}
