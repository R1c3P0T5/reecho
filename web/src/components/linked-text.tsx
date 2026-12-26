import { FindingReference } from "@/components/finding-link"
import { useFindingNumbers } from "@/hooks/use-finding-numbers"
import { inOrder } from "@/in-order"

const reference = /((?<![\w&/#])#[1-9]\d{0,8}(?!\w))/

/** Links #3 to that finding. */
export function LinkedText({ children }: { children: string }) {
  const numbers = useFindingNumbers()
  return inOrder(children.split(reference), (part, index) => {
    // split() puts what the pattern captures at the odd places.
    const number = index % 2 === 1 ? Number(part.slice(1)) : Number.NaN
    return numbers.has(number) ? <FindingReference number={number} /> : part
  })
}
