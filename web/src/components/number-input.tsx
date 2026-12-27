import type { ComponentProps } from "react"

import { Input } from "@/components/ui/input"

export const NumberInput = (props: ComponentProps<typeof Input>) => (
  <Input autoComplete="off" className="tabular-nums" {...props} />
)
