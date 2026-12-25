import { useFieldErrors } from "@/hooks/use-field-errors"
import { useSubmit } from "@/hooks/use-submit"

/** Sends the values of a form, given the field of each error code. A failure without a field is one of the whole form. */
export function useFormSubmit<Values>(
  action: (values: Values) => Promise<void>,
  fieldOfCode: Record<string, string>
) {
  const { submit, failure, pending } = useSubmit(action)
  const fieldErrors = useFieldErrors(failure, fieldOfCode)
  const formFailure = fieldErrors || pending ? undefined : failure
  return { submit, pending, fieldErrors, formFailure }
}
