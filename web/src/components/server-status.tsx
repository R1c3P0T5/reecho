import { CircleCheckIcon, TriangleAlertIcon } from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Spinner } from "@/components/ui/spinner"
import { type Status, useServerStatus } from "@/hooks/use-server-status"
import type { Text } from "@/i18n/en"
import { useText } from "@/i18n/language"

const icons = {
  checking: <Spinner aria-hidden="true" />,
  healthy: <CircleCheckIcon />,
  failing: <TriangleAlertIcon />,
  unreachable: <TriangleAlertIcon />,
}

function describe(status: Status, text: Text) {
  return status.state === "failing"
    ? text.serverStatus.failing.detail(status.httpStatus)
    : text.serverStatus[status.state].detail(location.host)
}

export function ServerStatus() {
  const text = useText()
  const status = useServerStatus()
  const down = status.state === "failing" || status.state === "unreachable"

  return (
    <Alert
      role="status"
      variant={down ? "destructive" : "default"}
      className="max-w-md"
    >
      {icons[status.state]}
      <AlertTitle>{text.serverStatus[status.state].title}</AlertTitle>
      <AlertDescription>{describe(status, text)}</AlertDescription>
    </Alert>
  )
}
