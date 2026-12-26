import type { ComponentProps } from "react"

import { Input } from "@/components/ui/input"

export const AddressInput = (props: ComponentProps<typeof Input>) => (
  <Input
    placeholder="https://"
    inputMode="url"
    autoComplete="off"
    autoCapitalize="none"
    spellCheck={false}
    {...props}
  />
)
