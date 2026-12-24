import { CircleCheckIcon, TriangleAlertIcon } from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Spinner } from "@/components/ui/spinner"
import { type Status, useServerStatus } from "@/hooks/use-server-status"

function describe(status: Status) {
  switch (status.state) {
    case "checking":
      return {
        icon: <Spinner aria-hidden="true" />,
        title: "Checking the server",
        detail: `Waiting for ${location.host} to answer.`,
      }
    case "healthy":
      return {
        icon: <CircleCheckIcon />,
        title: "Server is running",
        detail: `${location.host} is ready.`,
      }
    case "failing":
      return {
        variant: "destructive" as const,
        icon: <TriangleAlertIcon />,
        title: "Server has a problem",
        detail: `/healthz answered with HTTP ${status.httpStatus}. Check the log of Reecho or of its proxy.`,
      }
    case "unreachable":
      return {
        variant: "destructive" as const,
        icon: <TriangleAlertIcon />,
        title: "Server is unreachable",
        detail: `Check that Reecho is running at ${location.host}. This page keeps trying.`,
      }
  }
}

export function ServerStatus() {
  const { variant, icon, title, detail } = describe(useServerStatus())

  return (
    <Alert role="status" variant={variant} className="max-w-md">
      {icon}
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>{detail}</AlertDescription>
    </Alert>
  )
}
