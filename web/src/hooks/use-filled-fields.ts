import { useState } from "react"

/** Puts values into chosen fields of a form, and leaves what the user typed into the others. */
export function useFilledFields<Details extends object>(details: Details) {
  const [filled, setFilled] = useState({
    values: {} as Partial<Details>,
    revisions: new Map<keyof Details, number>(),
  })

  function fill(source: Partial<Details>, fields: (keyof Details)[]) {
    setFilled(({ values, revisions }) => ({
      values: {
        ...values,
        ...Object.fromEntries(fields.map((field) => [field, source[field]])),
      },
      revisions: new Map([
        ...revisions,
        ...fields.map(
          (field) => [field, (revisions.get(field) ?? 0) + 1] as const
        ),
      ]),
    }))
  }

  return {
    /** What the fields start from. */
    shown: { ...details, ...filled.values },
    /** A field reads its first value only, so a filled one starts anew. */
    keyOf: (field: keyof Details) =>
      `${String(field)} ${filled.revisions.get(field) ?? 0}`,
    fill,
  }
}
