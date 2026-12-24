import { useState } from "react"

import { PasswordForm } from "@/components/password-form"
import { useText } from "@/i18n/language"

export function ChangePassword({ userName }: { userName: string }) {
  const text = useText()
  const [changed, setChanged] = useState(false)
  return (
    <section
      className="flex max-w-form flex-col gap-4"
      onInput={() => setChanged(false)}
    >
      <div>
        <h2 className="font-medium">{text.password}</h2>
        <p className="text-muted-foreground">{text.passwordChangeEffect}</p>
      </div>
      <PasswordForm
        userName={userName}
        submitLabel={text.changePassword}
        onChanged={() => setChanged(true)}
      />
      <p role="status">{changed && text.passwordChanged}</p>
    </section>
  )
}
