import type { RequestError } from "@/api"
import type { Text } from "@/i18n/en"

export function describeFailure({ status, code }: RequestError, text: Text) {
  if (status === undefined) return text.noResponse(location.host)
  if (code && Object.hasOwn(text.errors, code)) {
    return text.errors[code as keyof Text["errors"]]
  }
  return text.unexpectedResponse(status)
}
